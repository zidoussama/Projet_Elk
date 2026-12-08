const express = require("express");
const {
    createSearchHistory,
    getSearchHistory,
    clearSearchHistory,
    rerunSearchHistory
} = require("../controllers/SearchHistoryController");
const authenticate = require("../middleware/AuthMiddleware");

const router = express.Router();

router.post("/", authenticate, createSearchHistory);
router.get("/", authenticate, getSearchHistory);
router.delete("/", authenticate, clearSearchHistory);
router.post("/:id/run", authenticate, rerunSearchHistory);

module.exports = router;
