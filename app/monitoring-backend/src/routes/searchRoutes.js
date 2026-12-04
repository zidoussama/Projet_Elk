const express = require("express");
const {
    searchLogs,
    exportLogsCsv
} = require("../controllers/LogSearchController");
const authenticate = require("../middleware/AuthMiddleware");

const router = express.Router();

router.get("/search/export", authenticate, exportLogsCsv);
router.get("/search", authenticate, searchLogs);

module.exports = router;
