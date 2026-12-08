const { parseFileListQuery } = require("../services/fileListing");

describe("file listing query", () => {
    it("uses safe defaults and sorts newest uploads first", () => {
        expect(parseFileListQuery()).toMatchObject({
            page: 1,
            limit: 25,
            status: "all",
            sortBy: "uploadDate",
            sortOrder: "desc",
            filter: {},
            sort: { uploadDate: -1, _id: -1 }
        });
    });

    it("builds server filters and sort for the requested file list", () => {
        expect(parseFileListQuery({
            page: "3",
            limit: "5",
            search: "log[1].csv",
            status: "indexed",
            from: "2026-11-01",
            to: "2026-11-30",
            sortBy: "filename",
            sortOrder: "asc"
        })).toMatchObject({
            page: 3,
            limit: 5,
            filter: {
                filename: { $regex: "log\\[1\\]\\.csv", $options: "i" },
                status: "indexed",
                uploadDate: {
                    $gte: new Date("2026-11-01T00:00:00.000Z"),
                    $lte: new Date("2026-11-30T23:59:59.999Z")
                }
            },
            sort: { filename: 1, _id: 1 }
        });
    });

    it.each([
        [{ page: "0" }, /page must be between/],
        [{ limit: "101" }, /limit must be between/],
        [{ status: "unknown" }, /status must be one of/],
        [{ sortBy: "content" }, /sortBy must be one of/],
        [{ sortOrder: "random" }, /sortOrder must be either/],
        [{ from: "2026-02-30" }, /from must be a valid/],
        [{ from: "2026-12-02", to: "2026-12-01" }, /from must be before/],
        [{ search: "x".repeat(101) }, /search must be/]
    ])("rejects invalid query parameters: %o", (query, expectedError) => {
        expect(() => parseFileListQuery(query)).toThrow(expectedError);
    });
});
