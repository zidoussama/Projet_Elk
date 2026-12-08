const path = require("node:path");
const { File } = require("../Models/FilesModels");
const elasticClient = require("../config/elasticsearch");
const { normalizeLogRecord } = require("../utils/logLevel");

const PREVIEW_SIZE = 10;

function buildFilePreview(file) {
    const content = file.buffer.toString("utf8");
    const type = path.extname(file.originalname).toLowerCase().slice(1);
    const lines = type === "json"
        ? (Array.isArray(JSON.parse(content))
            ? JSON.parse(content).map(record => JSON.stringify(record))
            : [JSON.stringify(JSON.parse(content))])
        : content.split(/\r?\n/).filter(line => line.trim() !== "");

    return {
        filename: path.basename(file.originalname),
        type,
        size: file.buffer.length,
        lineCount: lines.length,
        preview: lines.slice(0, 10),
        validation: {
            valid: true,
            message: "File validation succeeded"
        }
    };
}

exports.previewFile = async (req, res) => {
    try {
        return res.status(200).json(buildFilePreview(req.file));
    } catch (error) {
        return res.status(400).json({
            error: error.message,
            validation: {
                valid: false,
                message: error.message
            }
        });
    }
};

exports.previewStoredFile = async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
        return res.status(400).json({ error: "Invalid file id" });
    }

    try {
        const file = await File.findById(req.params.id)
            .select("-content")
            .lean();
        if (!file) {
            return res.status(404).json({ error: "File not found" });
        }
        if (file.status !== "indexed") {
            return res.status(409).json({
                error: `File preview is unavailable while file status is "${file.status}"`
            });
        }

        const uploadId = file.uploadId || `u_${file._id.toString()}`;
        const response = await elasticClient.search({
            index: "logs-ecom-*",
            size: PREVIEW_SIZE,
            track_total_hits: true,
            query: {
                term: { upload_id: uploadId }
            },
            sort: [{ "@timestamp": "desc" }]
        });
        const hits = response.hits?.hits || [];
        const total = typeof response.hits?.total === "object"
            ? response.hits.total.value
            : (response.hits?.total || 0);

        return res.status(200).json({
            file: {
                id: file._id.toString(),
                filename: file.filename,
                type: file.type,
                size: file.size,
                status: file.status,
                uploadDate: file.uploadDate
            },
            total,
            preview: hits.map(hit => {
                const record = normalizeLogRecord(hit._source || {});
                return {
                    id: hit._id,
                    timestamp: record["@timestamp"] || record.timestamp || null,
                    level: record.level || null,
                    service: record.service || null,
                    message: record.message || null,
                    code: record.status_code ?? record.code ?? record.status ?? null
                };
            })
        });
    } catch (error) {
        console.error("Error previewing stored file:", error.message);
        return res.status(500).json({
            error: "Internal server error while previewing the file"
        });
    }
};

exports.buildFilePreview = buildFilePreview;
