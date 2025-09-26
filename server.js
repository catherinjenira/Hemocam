const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');

// Import database module
const db = require('./database/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Compression middleware
app.use(compression());

// Logging middleware
app.use(morgan('combined'));

// CORS configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://yourdomain.com'] 
    : ['http://localhost:3000', 'http://127.0.0.1:3000', 'file://'],
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// Ensure upload directories exist
const uploadDirs = [
  'uploads',
  'uploads/originals',
  'uploads/processed',
  'uploads/thumbnails'
];

uploadDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/originals/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${Date.now()}.jpg`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Upload photo endpoint
app.post('/api/upload', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No photo uploaded' });
    }

    const { metadata } = req.body;
    let parsedMetadata = {};
    
    if (metadata) {
      try {
        parsedMetadata = JSON.parse(metadata);
      } catch (e) {
        console.warn('Invalid metadata JSON:', e.message);
      }
    }

    const photoId = uuidv4();
    const originalPath = req.file.path;
    const processedPath = `uploads/processed/${photoId}.jpg`;
    const thumbnailPath = `uploads/thumbnails/${photoId}.jpg`;

    // Process the image with Sharp
    await sharp(originalPath)
      .resize(512, 512, { 
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 90 })
      .toFile(processedPath);

    // Create thumbnail
    await sharp(originalPath)
      .resize(200, 150, { 
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality: 80 })
      .toFile(thumbnailPath);

    // Store in database
    const photoData = {
      id: photoId,
      original_filename: req.file.filename,
      original_path: originalPath,
      processed_path: processedPath,
      thumbnail_path: thumbnailPath,
      metadata: JSON.stringify(parsedMetadata),
      created_at: new Date().toISOString(),
      file_size: req.file.size,
      mime_type: req.file.mimetype
    };

    const result = await db.insertPhoto(photoData);

    res.json({
      success: true,
      photo: {
        id: photoId,
        thumbnail_url: `/uploads/thumbnails/${photoId}.jpg`,
        processed_url: `/uploads/processed/${photoId}.jpg`,
        original_url: `/uploads/originals/${req.file.filename}`,
        metadata: parsedMetadata,
        created_at: photoData.created_at
      }
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ 
      error: 'Failed to process photo',
      details: error.message 
    });
  }
});

// Get all photos (gallery)
app.get('/api/photos', async (req, res) => {
  try {
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc' } = req.query;
    const offset = (page - 1) * limit;

    const photos = await db.getPhotos({
      limit: parseInt(limit),
      offset: parseInt(offset),
      sort,
      order: order.toUpperCase()
    });

    const totalCount = await db.getPhotoCount();

    res.json({
      success: true,
      photos: photos.map(photo => ({
        id: photo.id,
        thumbnail_url: `/uploads/thumbnails/${photo.id}.jpg`,
        processed_url: `/uploads/processed/${photo.id}.jpg`,
        original_url: `/uploads/originals/${photo.original_filename}`,
        metadata: JSON.parse(photo.metadata || '{}'),
        created_at: photo.created_at,
        file_size: photo.file_size
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount,
        pages: Math.ceil(totalCount / limit)
      }
    });

  } catch (error) {
    console.error('Get photos error:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve photos',
      details: error.message 
    });
  }
});

// Get single photo
app.get('/api/photos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const photo = await db.getPhotoById(id);

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    res.json({
      success: true,
      photo: {
        id: photo.id,
        thumbnail_url: `/uploads/thumbnails/${photo.id}.jpg`,
        processed_url: `/uploads/processed/${photo.id}.jpg`,
        original_url: `/uploads/originals/${photo.original_filename}`,
        metadata: JSON.parse(photo.metadata || '{}'),
        created_at: photo.created_at,
        file_size: photo.file_size
      }
    });

  } catch (error) {
    console.error('Get photo error:', error);
    res.status(500).json({ 
      error: 'Failed to retrieve photo',
      details: error.message 
    });
  }
});

// Delete photo
app.delete('/api/photos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const photo = await db.getPhotoById(id);

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    // Delete files from filesystem
    const filesToDelete = [
      photo.original_path,
      photo.processed_path,
      photo.thumbnail_path
    ];

    filesToDelete.forEach(filePath => {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });

    // Delete from database
    await db.deletePhoto(id);

    res.json({
      success: true,
      message: 'Photo deleted successfully'
    });

  } catch (error) {
    console.error('Delete photo error:', error);
    res.status(500).json({ 
      error: 'Failed to delete photo',
      details: error.message 
    });
  }
});

// Export photos as ZIP (placeholder)
app.post('/api/export', async (req, res) => {
  try {
    const { photoIds, format = 'zip' } = req.body;
    
    // In a real implementation, you would use a library like archiver
    // to create a ZIP file with the selected photos
    
    res.json({
      success: true,
      message: 'Export functionality would be implemented here',
      download_url: '/api/download/export.zip' // Placeholder
    });

  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ 
      error: 'Failed to export photos',
      details: error.message 
    });
  }
});

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'home.html'));
});

// Serve diagnostic/test pages from project root
app.get('/camera-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'camera-test.html'));
});

app.get('/simple-camera-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'simple-camera-test.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large' });
    }
  }
  
  console.error('Unhandled error:', error);
  res.status(500).json({ 
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? error.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Initialize database and start server
async function startServer() {
  try {
    await db.initialize();
    console.log('Database initialized successfully');
    
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`📸 Nail-bed capture system backend ready`);
      console.log(`📁 Photos will be stored in: ${path.join(__dirname, 'uploads')}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

startServer();
