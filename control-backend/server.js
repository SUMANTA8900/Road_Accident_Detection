require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const { Accident, Responder } = require('./db');
const { responders: demoResponders, nearestByType } = require('./locations');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const upload = multer({ dest: 'uploads/temp/' });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

mongoose.connect(process.env.MONGO_URI).then(async () => {
    console.log('MongoDB Connected');
    for (const responder of demoResponders) {
        await Responder.updateOne({ name: responder.name, type: responder.type }, { $setOnInsert: responder }, { upsert: true });
    }
    console.log('Demo responder locations ready');
}).catch(error => console.error('Database setup failed:', error.message));                                                 

app.post('/api/upload-video', upload.single('video'), async (req, res) => {
    const { lat, lng } = req.body;
    const latitude = Number(lat), longitude = Number(lng);
    if (!req.file || lat == null || lng == null || !String(lat).trim() || !String(lng).trim() ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'Provide a video and valid coordinates.' });
    }
    const formData = new FormData();
    formData.append('file', fs.createReadStream(req.file.path));
    
    try {
        const aiRes = await axios.post(`${process.env.AI_SERVICE_URL}/api/analyze`, formData, { headers: formData.getHeaders() });
        
        if (aiRes.data.status === 'accident_detected') {
            const responders = await Responder.find();
            const nearest = ['hospital', 'police'].map(type => nearestByType(latitude, longitude, responders, type)).filter(Boolean);
            const accident = new Accident({ lat: latitude, lng: longitude, severity: aiRes.data.severity, evidencePath: aiRes.data.evidence, dispatchedResponders: nearest.map(item => item.responder._id) });
            await accident.save();
            
            const popAccident = await Accident.findById(accident._id).populate('dispatchedResponders');
            const result = { ...popAccident.toObject(), nearest: nearest.map(item => ({ id: String(item.responder._id), type: item.responder.type, name: item.responder.name, distanceKm: item.distanceKm })) };
            io.emit('new_accident', result);
            return res.json({ success: true, data: result });
        }
        res.json({ success: true, message: "No accident detected." });
    } catch (e) { res.status(500).json({ error: 'Processing failed' }); }
    finally { fs.unlink(req.file.path, () => {}); }
});

app.get('/api/history', async (req, res) => {
    res.json(await Accident.find().populate('dispatchedResponders').sort({ timestamp: -1 }));
});

server.listen(process.env.PORT, () => console.log(`Node Backend running on port ${process.env.PORT}`));
