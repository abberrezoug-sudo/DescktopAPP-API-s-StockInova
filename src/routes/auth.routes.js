const express = require('express');

const authController = require('../controllers/auth.controller');
const { uploadProfilePhoto } = require('../middlewares/upload.middleware');

const router = express.Router();
const profilePhotoUpload = uploadProfilePhoto.any();

router.post(
  '/signup',
  profilePhotoUpload,
  authController.signup
);
router.post('/login', authController.login);
router.get(
  '/businesses/:id/profile',
  authController.getBusinessProfile
);
router.patch(
  '/businesses/:id/profile',
  profilePhotoUpload,
  authController.updateBusinessProfile
);
router.get(
  '/businesses/:id/statistics',
  authController.getBusinessStatistics
);
router.patch(
  '/businesses/:id/profile-photo',
  profilePhotoUpload,
  authController.updateProfilePhoto
);

module.exports = router;
