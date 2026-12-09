const mongoose = require("mongoose");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const elasticClient = require("../config/elasticsearch");
const { File } = require("../Models/FilesModels");
const {
    buildDocuments,
    parseCsvRows,
    getLogstashFileSize,
    reconcileLogstashUploads,
    writeLogstashUpload
} = require("../services/fileIngestion");

function createFile(type, content) {
    return {
        _id: new mongoose.Types.ObjectId(),
        filename: `test.${type}`,
        type,
        content: Buffer.from(content)
    };
}

describe("file ingestion documents", () => {
    it("builds indexed documents from CSV records", () => {
        const file = createFile("csv", "timestamp,level,message\n2026-11-18T10:00:00Z,INFO,Started\n");
        const documents = buildDocuments(file);

        expect(documents).toHaveLength(1);
        expect(documents[0].level).toBe("INFO");
        expect(documents[0].source_format).toBe("csv");
    });

    it("builds indexed documents from JSON arrays", () => {
        const file = createFile("json", '[{"level":" error ","message":"Failed"}]');
        const documents = buildDocuments(file);

        expect(documents).toHaveLength(1);
        expect(documents[0].level).toBe("ERROR");
        expect(documents[0].source_format).toBe("json");
    });

    it("normalizes CSV warning aliases before indexing", () => {
        const file = createFile("csv", "timestamp,level,message\n2026-11-18T10:00:00Z,warn,Slow request\n");
        const documents = buildDocuments(file);

        expect(documents[0].level).toBe("WARNING");
    });

    it("builds one indexed document per TXT line", () => {
        const file = createFile("txt", "First line\nSecond line\n");
        const documents = buildDocuments(file);

        expect(documents).toHaveLength(2);
        expect(documents[0].message).toBe("First line");
        expect(documents[1].level).toBe("INFO");
    });

    it("parses quoted CSV fields", () => {
        expect(parseCsvRows("level,message\nINFO,\"Started, ready\"\n"))
            .toEqual([
                ["level", "message"],
                ["INFO", "Started, ready"]
            ]);
    });
});

describe("Logstash upload size reconciliation", () => {
    it("writes upload content larger than the Mongo BSON document limit to disk", async () => {
        const uploadId = "u_20261201_large";
        const filename = "logs.jsonl";
        const watchDir = await fs.mkdtemp(path.join(os.tmpdir(), "elk-upload-large-"));
        const previousWatchDir = process.env.LOGSTASH_WATCH_DIR;
        const content = Buffer.alloc(16 * 1024 * 1024 + 1, 0x61);
        const file = {
            _id: new mongoose.Types.ObjectId(),
            uploadId,
            filename,
            type: "json"
        };

        try {
            process.env.LOGSTASH_WATCH_DIR = watchDir;
            await writeLogstashUpload(file, content);

            const stats = await fs.stat(path.join(watchDir, `${uploadId}_${filename}`));
            expect(stats.size).toBe(content.length);
        } finally {
            if (previousWatchDir === undefined) {
                delete process.env.LOGSTASH_WATCH_DIR;
            } else {
                process.env.LOGSTASH_WATCH_DIR = previousWatchDir;
            }
            await fs.rm(watchDir, { recursive: true, force: true });
        }
    });

    it("reads the source file size and uses a non-destructive size update", async () => {
        const uploadId = "u_20261201_abcd";
        const filename = "logs.csv";
        const content = "timestamp,level,message\n2026-12-01T10:00:00Z,INFO,Ready\n";
        const watchDir = await fs.mkdtemp(path.join(os.tmpdir(), "elk-upload-"));
        const watchPath = path.join(watchDir, `${uploadId}_${filename}`);
        const previousWatchDir = process.env.LOGSTASH_WATCH_DIR;
        const originalSearch = elasticClient.search;
        const originalFindOneAndUpdate = File.findOneAndUpdate;
        let updateArguments;

        try {
            process.env.LOGSTASH_WATCH_DIR = watchDir;
            await fs.writeFile(watchPath, content);
            elasticClient.search = async () => ({
                aggregations: {
                    uploads: {
                        buckets: [{
                            key: uploadId,
                            doc_count: 1,
                            files: {
                                buckets: [{ key: `/logs/${uploadId}_${filename}` }]
                            },
                            formats: {
                                buckets: [{ key: "csv" }]
                            }
                        }]
                    }
                }
            });
            File.findOneAndUpdate = async (...args) => {
                updateArguments = args;
                return null;
            };

            expect(await getLogstashFileSize(uploadId, filename))
                .toBe(Buffer.byteLength(content));

            await reconcileLogstashUploads();

            expect(updateArguments[1].$max).toEqual({
                size: Buffer.byteLength(content)
            });
            expect(updateArguments[1].$set).not.toHaveProperty("size");

            await fs.unlink(watchPath);
            updateArguments = undefined;
            await reconcileLogstashUploads();

            expect(updateArguments[1].$set).not.toHaveProperty("size");
            expect(updateArguments[1].$max).toBeUndefined();
            expect(updateArguments[1].$setOnInsert.size).toBe(0);
        } finally {
            elasticClient.search = originalSearch;
            File.findOneAndUpdate = originalFindOneAndUpdate;
            if (previousWatchDir === undefined) {
                delete process.env.LOGSTASH_WATCH_DIR;
            } else {
                process.env.LOGSTASH_WATCH_DIR = previousWatchDir;
            }
            await fs.rm(watchDir, { recursive: true, force: true });
        }
    });
});
