const mongoose = require('mongoose');

const ResponderSchema = new mongoose.Schema({
    name: String, type: String, lat: Number, lng: Number
});
const AccidentSchema = new mongoose.Schema({
    lat: Number, lng: Number, severity: String, evidencePath: String,
    timestamp: { type: Date, default: Date.now },
    dispatchedResponders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Responder' }]
});

module.exports = {
    Responder: mongoose.model('Responder', ResponderSchema),
    Accident: mongoose.model('Accident', AccidentSchema)
};