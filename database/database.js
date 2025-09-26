const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class Database {
  constructor() {
    this.db = null;
    this.dbPath = path.join(__dirname, 'photos.db');
  }

  async initialize() {
    return new Promise((resolve, reject) => {
      // Ensure database directory exists
      const dbDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }

      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
        } else {
          console.log('Connected to SQLite database');
          this.createTables().then(resolve).catch(reject);
        }
      });
    });
  }

  async createTables() {
    return new Promise((resolve, reject) => {
      const createPhotosTable = `
        CREATE TABLE IF NOT EXISTS photos (
          id TEXT PRIMARY KEY,
          original_filename TEXT NOT NULL,
          original_path TEXT NOT NULL,
          processed_path TEXT NOT NULL,
          thumbnail_path TEXT NOT NULL,
          metadata TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          file_size INTEGER,
          mime_type TEXT,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;

      const createIndexes = [
        'CREATE INDEX IF NOT EXISTS idx_photos_created_at ON photos(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_photos_file_size ON photos(file_size)'
      ];

      this.db.run(createPhotosTable, (err) => {
        if (err) {
          console.error('Error creating photos table:', err);
          reject(err);
          return;
        }

        // Create indexes
        let completed = 0;
        const total = createIndexes.length;

        if (total === 0) {
          resolve();
          return;
        }

        createIndexes.forEach(indexSQL => {
          this.db.run(indexSQL, (err) => {
            if (err) {
              console.error('Error creating index:', err);
              reject(err);
              return;
            }
            completed++;
            if (completed === total) {
              resolve();
            }
          });
        });
      });
    });
  }

  async insertPhoto(photoData) {
    return new Promise((resolve, reject) => {
      const sql = `
        INSERT INTO photos (
          id, original_filename, original_path, processed_path, 
          thumbnail_path, metadata, created_at, file_size, mime_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        photoData.id,
        photoData.original_filename,
        photoData.original_path,
        photoData.processed_path,
        photoData.thumbnail_path,
        photoData.metadata,
        photoData.created_at,
        photoData.file_size,
        photoData.mime_type
      ];

      this.db.run(sql, params, function(err) {
        if (err) {
          console.error('Error inserting photo:', err);
          reject(err);
        } else {
          resolve({ id: photoData.id, changes: this.changes });
        }
      });
    });
  }

  async getPhotos(options = {}) {
    return new Promise((resolve, reject) => {
      const { limit = 20, offset = 0, sort = 'created_at', order = 'DESC' } = options;
      
      const sql = `
        SELECT * FROM photos 
        ORDER BY ${sort} ${order}
        LIMIT ? OFFSET ?
      `;

      this.db.all(sql, [limit, offset], (err, rows) => {
        if (err) {
          console.error('Error getting photos:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  async getPhotoById(id) {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT * FROM photos WHERE id = ?';
      
      this.db.get(sql, [id], (err, row) => {
        if (err) {
          console.error('Error getting photo by ID:', err);
          reject(err);
        } else {
          resolve(row);
        }
      });
    });
  }

  async getPhotoCount() {
    return new Promise((resolve, reject) => {
      const sql = 'SELECT COUNT(*) as count FROM photos';
      
      this.db.get(sql, [], (err, row) => {
        if (err) {
          console.error('Error getting photo count:', err);
          reject(err);
        } else {
          resolve(row.count);
        }
      });
    });
  }

  async deletePhoto(id) {
    return new Promise((resolve, reject) => {
      const sql = 'DELETE FROM photos WHERE id = ?';
      
      this.db.run(sql, [id], function(err) {
        if (err) {
          console.error('Error deleting photo:', err);
          reject(err);
        } else {
          resolve({ changes: this.changes });
        }
      });
    });
  }

  async updatePhotoMetadata(id, metadata) {
    return new Promise((resolve, reject) => {
      const sql = `
        UPDATE photos 
        SET metadata = ?, updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `;
      
      this.db.run(sql, [JSON.stringify(metadata), id], function(err) {
        if (err) {
          console.error('Error updating photo metadata:', err);
          reject(err);
        } else {
          resolve({ changes: this.changes });
        }
      });
    });
  }

  async searchPhotos(searchTerm) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM photos 
        WHERE original_filename LIKE ? 
        OR metadata LIKE ?
        ORDER BY created_at DESC
      `;
      
      const searchPattern = `%${searchTerm}%`;
      
      this.db.all(sql, [searchPattern, searchPattern], (err, rows) => {
        if (err) {
          console.error('Error searching photos:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  async getPhotosByDateRange(startDate, endDate) {
    return new Promise((resolve, reject) => {
      const sql = `
        SELECT * FROM photos 
        WHERE created_at BETWEEN ? AND ?
        ORDER BY created_at DESC
      `;
      
      this.db.all(sql, [startDate, endDate], (err, rows) => {
        if (err) {
          console.error('Error getting photos by date range:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }

  async close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('Error closing database:', err);
            reject(err);
          } else {
            console.log('Database connection closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }
}

module.exports = new Database();
