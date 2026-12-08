const express = require("express");
const {
    getFile,
    getAllFiles,
    deleteFile
} = require("../controllers/FileController");
const { previewStoredFile } = require("../controllers/FilePreviewController");
const authenticate = require("../middleware/AuthMiddleware");

const router = express.Router();

router.get("/", authenticate, getAllFiles);
router.get("/:id/preview", authenticate, previewStoredFile);
router.get("/:id/download", authenticate, getFile);
router.delete("/:id", authenticate, deleteFile);

module.exports = router;
