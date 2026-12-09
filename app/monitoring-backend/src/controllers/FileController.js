const path = require("node:path");
const fs = require("node:fs/promises");
const { createReadStream } = require("node:fs");
const { File } = require("../Models/FilesModels");
const {
    getLogstashUploadPath,
    reconcileLogstashUploadsIfDue
} = require("../services/fileIngestion");
const { parseFileListQuery } = require("../services/fileListing");

exports.getFile = async (req, res) => {
    try {
        const fileData = await File.findById(req.params.id);
        if (!fileData) {
            return res.status(404).json({ error: "File not found" });
        }

        const contentTypes = {
            csv: "text/csv",
            json: "application/json",
            txt: "text/plain"
        };

        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${path.basename(fileData.filename)}"`
        );
        res.setHeader("Content-Type", contentTypes[fileData.type]);
        if (fileData.content) {
            return res.send(fileData.content);
        }

        const storedPath = getLogstashUploadPath(fileData);
        try {
            await fs.access(storedPath);
        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({ error: "Stored file content not found" });
            }
            throw error;
        }

        const stream = createReadStream(storedPath);
        stream.on("error", (error) => {
            console.error("Error streaming stored file:", error.message);
            if (!res.headersSent) {
                res.status(500).json({ error: "Internal server error while retrieving the file" });
            } else {
                res.destroy(error);
            }
        });
        return stream.pipe(res);
    } catch (error) {
        console.error("Error retrieving file:", error.message);
        return res.status(500).json({
            error: "Internal server error while retrieving the file"
        });
    }
};

exports.getAllFiles = async (req, res) => {
    let query;
    try {
        query = parseFileListQuery(req.query);
    } catch (error) {
        return res.status(400).json({ error: error.message });
    }

    try {
        try {
            await reconcileLogstashUploadsIfDue();
        } catch (error) {
            console.warn("Logstash reconciliation unavailable:", error.message);
        }

        const [total, logTotals] = await Promise.all([
            File.countDocuments(query.filter),
            File.aggregate([
                { $match: query.filter },
                {
                    $group: {
                        _id: null,
                        totalIndexedLogs: { $sum: { $ifNull: ["$logCount", 0] } }
                    }
                }
            ])
        ]);
        const pages = Math.max(1, Math.ceil(total / query.limit));
        const page = Math.min(query.page, pages);
        const files = await File.find(query.filter)
            .select("-content")
            .sort(query.sort)
            .skip((page - 1) * query.limit)
            .limit(query.limit)
            .lean();

        return res.status(200).json({
            count: total,
            total,
            totalIndexedLogs: logTotals[0]?.totalIndexedLogs || 0,
            page,
            limit: query.limit,
            pages,
            files
        });
    } catch (error) {
        console.error("Error listing files:", error.message);
        return res.status(500).json({
            error: "Internal server error while listing files"
        });
    }
};

exports.deleteFile = async (req, res) => {
    try {
        if (!req.params.id.match(/^[a-f\d]{24}$/i)) {
            return res.status(400).json({ error: "Invalid file id" });
        }

        const deletedFile = await File.findByIdAndDelete(req.params.id);
        if (!deletedFile) {
            return res.status(404).json({ error: "File not found" });
        }

        return res.status(200).json({
            message: "File deleted successfully",
            file: {
                id: deletedFile._id,
                filename: deletedFile.filename,
                type: deletedFile.type,
                status: deletedFile.status,
                uploadDate: deletedFile.uploadDate
            }
        });
    } catch (error) {
        console.error("Error deleting file:", error.message);
        return res.status(500).json({
            error: "Internal server error while deleting the file"
        });
    }
};
