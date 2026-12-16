const express = require("express");
const { getSitemap } = require("../controllers/sitemap-controller");

const router = express.Router();

// at the site root, not under /api/v1: robots.txt names https://<site>/sitemap.xml,
// and a sitemap may only list addresses at or below its own folder
router.get("/sitemap.xml", getSitemap);

module.exports = router;
