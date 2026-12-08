const { File } = require("../Models/FilesModels");
const fileIngestion = require("../services/fileIngestion");
const processUploadedFile = vi.spyOn(fileIngestion, "processUploadedFile");
const { uploadFile } = require("../controllers/FileUploadController");

describe("file upload ownership", () => {
    beforeEach(() => {
        processUploadedFile.mockReset();
    });

    it("stores the authenticated Better Auth user id on the uploaded file", async () => {
        const uploadedFile = {
            _id: "file-1",
            status: "indexed"
        };
        const save = vi.spyOn(File.prototype, "save").mockResolvedValue(undefined);
        processUploadedFile.mockResolvedValue(uploadedFile);
        const req = {
            user: { id: "better-auth-user-123" },
            file: {
                originalname: "logs.txt",
                buffer: Buffer.from("log line")
            }
        };
        const res = {
            status: vi.fn(),
            json: vi.fn()
        };
        res.status.mockReturnValue(res);

        await uploadFile(req, res);

        expect(save.mock.instances[0].uploadedBy).toBe("better-auth-user-123");
        expect(save).toHaveBeenCalledOnce();
        expect(res.status).toHaveBeenCalledWith(201);
        save.mockRestore();
    });

    it("rejects uploads without an authenticated user id", async () => {
        const save = vi.spyOn(File.prototype, "save");
        const res = {
            status: vi.fn(),
            json: vi.fn()
        };
        res.status.mockReturnValue(res);

        await uploadFile({
            file: {
                originalname: "logs.txt",
                buffer: Buffer.from("log line")
            }
        }, res);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ error: "Authentication required" });
        expect(save).not.toHaveBeenCalled();
        save.mockRestore();
    });

    it("uses a string field for Better Auth user ids", () => {
        expect(File.schema.path("uploadedBy").instance).toBe("String");
        expect(File.schema.path("uploadedBy").isRequired).toBe(true);
    });
});
