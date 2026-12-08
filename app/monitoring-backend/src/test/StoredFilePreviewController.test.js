const { File } = require("../Models/FilesModels");
const elasticClient = require("../config/elasticsearch");
const findByIdMock = vi.spyOn(File, "findById");
const elasticSearchMock = vi.spyOn(elasticClient, "search");
const { previewStoredFile } = require("../controllers/FilePreviewController");

function createResponse() {
    const response = {
        status: vi.fn(),
        json: vi.fn()
    };
    response.status.mockReturnValue(response);
    return response;
}

function createFileQuery(file) {
    return {
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue(file)
    };
}

describe("stored file preview", () => {
    beforeEach(() => {
        findByIdMock.mockReset();
        elasticSearchMock.mockReset();
    });

    it("returns metadata and the first ten indexed log records", async () => {
        const fileId = "64f000000000000000000001";
        const file = {
            _id: fileId,
            filename: "checkout.csv",
            type: "csv",
            size: 2048,
            status: "indexed",
            uploadDate: new Date("2025-05-23T14:26:00.000Z"),
            uploadId: "u_20250523_abcd"
        };
        findByIdMock.mockReturnValue(createFileQuery(file));
        elasticSearchMock.mockResolvedValue({
            hits: {
                total: { value: 286491 },
                hits: [{
                    _id: "log-1",
                    _source: {
                        "@timestamp": "2025-05-23T14:42:18.320Z",
                        level: "err",
                        service: "payment-service",
                        message: "Payment gateway timeout",
                        status_code: 504
                    }
                }]
            }
        });
        const res = createResponse();

        await previewStoredFile({ params: { id: fileId } }, res);

        expect(findByIdMock).toHaveBeenCalledWith(fileId);
        expect(elasticSearchMock).toHaveBeenCalledWith({
            index: "logs-ecom-*",
            size: 10,
            track_total_hits: true,
            query: { term: { upload_id: "u_20250523_abcd" } },
            sort: [{ "@timestamp": "desc" }]
        });
        expect(res.json).toHaveBeenCalledWith({
            file: {
                id: fileId,
                filename: "checkout.csv",
                type: "csv",
                size: 2048,
                status: "indexed",
                uploadDate: file.uploadDate
            },
            total: 286491,
            preview: [{
                id: "log-1",
                timestamp: "2025-05-23T14:42:18.320Z",
                level: "ERROR",
                service: "payment-service",
                message: "Payment gateway timeout",
                code: 504
            }]
        });
    });

    it("rejects invalid file ids before querying storage", async () => {
        const res = createResponse();

        await previewStoredFile({ params: { id: "invalid-id" } }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(findByIdMock).not.toHaveBeenCalled();
        expect(elasticSearchMock).not.toHaveBeenCalled();
    });

    it("does not query Elasticsearch until the file is indexed", async () => {
        findByIdMock.mockReturnValue(createFileQuery({
            _id: "64f000000000000000000001",
            status: "ingesting"
        }));
        const res = createResponse();

        await previewStoredFile({
            params: { id: "64f000000000000000000001" }
        }, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(elasticSearchMock).not.toHaveBeenCalled();
    });
});
