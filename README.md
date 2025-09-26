# Nail-Bed Capture System

A comprehensive nail-bed capture system with backend photo storage and gallery management.

## Features

### Frontend
- **Real-time Camera Capture**: High-quality nail-bed image capture with quality indicators
- **Quality Control**: Automatic sharpness, exposure, and glare detection
- **Fixed Processing Pipeline**: Consistent image processing across all devices
- **Local Storage**: Temporary storage of captures before upload
- **Gallery View**: Browse and manage uploaded photos

### Backend
- **Photo Storage**: Secure file storage with organized directory structure
- **Image Processing**: Automatic resizing and thumbnail generation using Sharp
- **Database Management**: SQLite database for photo metadata
- **RESTful API**: Complete API for photo management
- **Security**: Rate limiting, CORS protection, and input validation

## Installation

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start the Server**
   ```bash
   npm start
   ```
   
   For development with auto-restart:
   ```bash
   npm run dev
   ```

3. **Access the Application**
   Open your browser and navigate to `http://localhost:3000`

## API Endpoints

### Photo Management
- `POST /api/upload` - Upload a new photo
- `GET /api/photos` - Get all photos (with pagination)
- `GET /api/photos/:id` - Get a specific photo
- `DELETE /api/photos/:id` - Delete a photo

### Utility
- `GET /api/health` - Health check endpoint
- `POST /api/export` - Export photos (placeholder)

## File Structure

```
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
├── home.html             # Frontend application
├── database/
│   └── database.js       # Database operations
├── uploads/              # Photo storage directory
│   ├── originals/        # Original uploaded photos
│   ├── processed/        # Processed photos (512x512)
│   └── thumbnails/       # Thumbnail images (200x150)
└── database/
    └── photos.db         # SQLite database file
```

## Usage

### Capturing Photos
1. Click "Start Camera" to begin
2. Position your fingernail within the overlay area
3. Wait for quality indicators to turn green
4. Photos will be auto-captured or use the "Capture" button manually

### Managing Photos
1. **Captures Tab**: View recently captured photos (local)
2. **Gallery Tab**: View all uploaded photos from server
3. **Export Tab**: Upload photos to server or export data
4. **Settings Tab**: Adjust quality thresholds

### Uploading to Server
1. Capture photos using the camera
2. Go to the "Export" tab
3. Click "Upload to Server" to save photos permanently
4. View uploaded photos in the "Gallery" tab

## Configuration

### Environment Variables
- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment mode (development/production)

### Quality Thresholds
- **Sharpness**: Laplacian variance threshold (default: 120)
- **Exposure**: Overexposed pixel ratio (default: 3%)
- **Glare**: Specular reflection ratio (default: 2%)

## Security Features

- **Rate Limiting**: 100 requests per 15 minutes per IP
- **File Validation**: Only image files allowed
- **Size Limits**: 10MB maximum file size
- **CORS Protection**: Configurable cross-origin policies
- **Input Sanitization**: All inputs validated and sanitized

## Database Schema

### Photos Table
- `id`: Unique photo identifier
- `original_filename`: Original uploaded filename
- `original_path`: Path to original file
- `processed_path`: Path to processed file
- `thumbnail_path`: Path to thumbnail file
- `metadata`: JSON metadata from capture
- `created_at`: Timestamp of creation
- `file_size`: File size in bytes
- `mime_type`: MIME type of the file

## Development

### Prerequisites
- Node.js 16.0.0 or higher
- npm or yarn package manager

### Running in Development Mode
```bash
npm run dev
```

This will start the server with nodemon for automatic restarts on file changes.

### Adding New Features
1. Backend: Add new routes in `server.js`
2. Frontend: Update JavaScript functions in `home.html`
3. Database: Add new tables/columns in `database/database.js`

## Troubleshooting

### Common Issues

1. **Camera not working**: Ensure HTTPS or localhost for camera access
2. **Upload failures**: Check file size limits and network connectivity
3. **Database errors**: Ensure write permissions in the database directory
4. **Port conflicts**: Change the PORT environment variable

### Logs
Check the console output for detailed error messages and debugging information.

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please check the troubleshooting section or create an issue in the project repository.
