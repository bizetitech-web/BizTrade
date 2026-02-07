const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const authMiddleware = require('../middleware/auth.middleware');
const multer = require('multer');
const fs = require('fs');

const upload = multer({ storage: multer.memoryStorage() });

// List documents
router.get('/', authMiddleware.authenticate, [
    query('documentTypeId').optional().isInt().toInt(),
    query('entityType').optional().trim(),
    query('entityId').optional().isInt().toInt(),
    query('status').optional().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 200 }).toInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const Document = require('../models/document.model');
        const docs = await Document.findAll(req.query);
        res.json(docs);
    } catch (error) {
        console.error('Get documents error:', error);
        res.status(500).json({ error: 'Failed to fetch documents' });
    }
});

// Get document by id
router.get('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const Document = require('../models/document.model');
        const doc = await Document.findById(req.params.id);
        if (!doc) return res.status(404).json({ error: 'Document not found' });
        res.json(doc);
    } catch (error) {
        console.error('Get document error:', error);
        res.status(500).json({ error: 'Failed to fetch document' });
    }
});

// Download / stream file
router.get('/:id/file', authMiddleware.authenticate, async (req, res) => {
    try {
        const Document = require('../models/document.model');
        const doc = await Document.findById(req.params.id);
        if (!doc) return res.status(404).json({ error: 'Document not found' });

        const filePath = doc.file_path;
        if (!filePath || !fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });

        res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${doc.file_name || 'file'}"`);

        const stream = fs.createReadStream(filePath);
        stream.pipe(res);
    } catch (error) {
        console.error('Stream document file error:', error);
        res.status(500).json({ error: 'Failed to stream file' });
    }
});

// Create document (file upload expected under field 'file')
router.post('/', authMiddleware.authenticate, upload.single('file'), [
    body('documentTypeId').isInt(),
    body('documentNumber').optional().trim(),
    body('documentDate').isISO8601().toDate(),
    body('entityType').trim().notEmpty(),
    body('entityId').isInt(),
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        if (!req.file) return res.status(400).json({ error: 'File is required' });

        const documentData = {
            ...req.body,
            createdBy: req.user.userId
        };

        const Document = require('../models/document.model');
        const created = await Document.create(documentData, req.file);
        res.status(201).json(created);
    } catch (error) {
        console.error('Create document error:', error);
        res.status(500).json({ error: 'Failed to create document' });
    }
});

// Update document status
router.put('/:id/status', authMiddleware.authenticate, [
    body('status').trim().notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const Document = require('../models/document.model');
        const updated = await Document.updateStatus(req.params.id, req.body.status, req.user.userId);
        if (!updated) return res.status(404).json({ error: 'Document not found' });
        res.json(updated);
    } catch (error) {
        console.error('Update document status error:', error);
        res.status(500).json({ error: 'Failed to update document status' });
    }
});

// Soft delete document
router.delete('/:id', authMiddleware.authenticate, async (req, res) => {
    try {
        const Document = require('../models/document.model');
        const deleted = await Document.delete(req.params.id, req.user.userId);
        if (!deleted) return res.status(404).json({ error: 'Document not found' });
        res.json({ message: 'Document deleted' });
    } catch (error) {
        console.error('Delete document error:', error);
        res.status(500).json({ error: 'Failed to delete document' });
    }
});

// Get document types
router.get('/types/list', authMiddleware.authenticate, async (req, res) => {
    try {
        const Document = require('../models/document.model');
        const types = await Document.getDocumentTypes(req.query.category);
        res.json(types);
    } catch (error) {
        console.error('Get document types error:', error);
        res.status(500).json({ error: 'Failed to fetch document types' });
    }
});

// Get required documents for an entity
router.get('/required', authMiddleware.authenticate, [
    query('entityType').trim().notEmpty(),
    query('entityId').isInt().toInt()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const Document = require('../models/document.model');
        const reqDocs = await Document.getRequiredDocuments(req.query.entityType, req.query.entityId);
        res.json(reqDocs);
    } catch (error) {
        console.error('Get required documents error:', error);
        res.status(500).json({ error: 'Failed to fetch required documents' });
    }
});

module.exports = router;
