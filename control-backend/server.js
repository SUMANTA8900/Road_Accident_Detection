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

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const upload = multer({ dest: 'uploads/temp/' });

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

mongoose.connect(process.env.MONGO_URI).then(async () => {
    console.log('MongoDB Connected');
    if (await Responder.countDocuments() === 0) {
        await Responder.insertMany([
            { name: 'City Hospital', type: 'hospital', lat: 22.720, lng: 88.480 },
            { name: 'Barasat Police Station', type: 'police', lat: 22.725, lng: 88.475 }
        ]);
    }
});

app.post('/api/upload-video', upload.single('video'), async (req, res) => {
    const { lat, lng } = req.body;
    const formData = new FormData();
    formData.append('file', fs.createReadStream(req.file.path));
    
    try {
        const aiRes = await axios.post(`${process.env.AI_SERVICE_URL}/api/analyze`, formData, { headers: formData.getHeaders() });
        
        if (aiRes.data.status === 'accident_detected') {
            const responders = await Responder.find();
            const accident = new Accident({ lat, lng, severity: aiRes.data.severity, evidencePath: aiRes.data.evidence, dispatchedResponders: responders.map(r => r._id) });
            await accident.save();
            
            const popAccident = await Accident.findById(accident._id).populate('dispatchedResponders');
            io.emit('new_accident', popAccident);
            return res.json({ success: true, data: popAccident });
        }
        res.json({ success: true, message: "No accident detected." });
    } catch (e) { res.status(500).json({ error: 'Processing failed' }); }
});

app.get('/api/history', async (req, res) => {
    res.json(await Accident.find().populate('dispatchedResponders').sort({ timestamp: -1 }));
});

server.listen(process.env.PORT, () => console.log(`Node Backend running on port ${process.env.PORT}`));