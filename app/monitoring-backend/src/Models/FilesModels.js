const mongoose = require('mongoose');


const fileSchema = new mongoose.Schema({
    filename: { type: String, required: true },
    type: { 
        type: String, 
        required: true,
        enum: ['csv', 'json', 'txt'] },
    size: { 
        type: Number, 
        required: true },
    content: { 
        type: Buffer, 
        required: false },
    status: { 
        type: String,
        required: true,
        enum: ['indexed', 'ingesting', 'validated', 'failed'], 
    },
    logcontent: {
        type: String,
    },
    indexedCount: {
        type: Number,
        default: 0
    },
    logCount: {
        type: Number,
        default: 0
    },
    uploadId: {
        type: String,
        unique: true,
        sparse: true
    },
    sourceFormat: {
        type: String,
        enum: ['csv', 'json', 'txt']
    },
    ingestionType: {
        type: String,
        enum: ['api', 'logstash'],
        default: 'api'
    },
    indexedAt: {
        type: Date
    },
    indexingError: {
        type: String
    },
    uploadedBy: {
        type: String,
        required: true,
        index: true
    },
    uploadDate: { type: Date, default: Date.now }
});

fileSchema.index({ uploadDate: -1, _id: -1 });
fileSchema.index({ status: 1, uploadDate: -1, _id: -1 });
fileSchema.index({ filename: 1 });

exports.File = mongoose.model('File', fileSchema);
