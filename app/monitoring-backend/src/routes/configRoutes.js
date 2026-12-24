const express = require("express");
const router = express.Router();

router.get("/", (_request, response) => {
    response.json({
        kibanaUrl: process.env.KIBANA_URL?.trim(),
        grafanaUrl: process.env.GRAFANA_URL?.trim() 
    });
});

module.exports = router;
