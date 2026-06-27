const fs = require('fs');
const path = require('path');
const multer = require('multer');

const profilePhotoDirectory = path.join(__dirname, '..', '..', 'uploads', 'profile-photos');

fs.mkdirSync(profilePhotoDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profilePhotoDirectory);
  },
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

    cb(null, uniqueName);
  }
});

function fileFilter(req, file, cb) {
  if (!file.mimetype.startsWith('image/')) {
    const error = new Error('Profile photo must be an image file');
    error.statusCode = 400;
    cb(error);
    return;
  }

  cb(null, true);
}

const uploadProfilePhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024
  }
});

module.exports = {
  uploadProfilePhoto
};
