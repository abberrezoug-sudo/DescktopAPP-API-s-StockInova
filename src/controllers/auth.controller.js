// src/controllers/auth.controller.js

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const Business = require('../models/business.model');

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;

  return error;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function createToken(business) {
  return jwt.sign(
    {
      id: business.id,
      email: business.email
    },
    process.env.JWT_SECRET || 'secret',
    {
      expiresIn: '7d'
    }
  );
}

function buildPublicUrl(req, value) {
  if (!value) {
    return null;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `${req.protocol}://${req.get('host')}${value}`;
}

function formatBusiness(req, business) {
  if (!business) {
    return business;
  }

  return {
    ...business,
    profile_photo_full_url: buildPublicUrl(req, business.profile_photo_url)
  };
}

function validateSignupBody(body) {
  const {
    business_name,
    activity,
    city,
    phone,
    email,
    password
  } = body;

  if (
    !business_name ||
    !activity ||
    !city ||
    !phone ||
    !email ||
    !password
  ) {
    throw createError(
      400,
      'Missing required fields: business_name, activity, city, phone, email, password'
    );
  }
}

function isMultipartRequest(req) {
  const contentType = String(req.headers['content-type'] || '');
  return contentType.includes('multipart/form-data');
}

function getUploadedProfilePhoto(req) {
  if (req.file) {
    return req.file;
  }

  const files = req.files || {};

  if (Array.isArray(files) && files.length > 0) {
    return files[0];
  }

  const acceptedFields = [
    'profile_photo',
    'profilePhoto',
    'photo',
    'image',
    'profile_image'
  ];

  for (const field of acceptedFields) {
    if (Array.isArray(files[field]) && files[field][0]) {
      return files[field][0];
    }
  }

  for (const key of Object.keys(files)) {
    const value = files[key];
    if (Array.isArray(value) && value[0]) {
      return value[0];
    }
  }

  return null;
}

async function signup(req, res, next) {
  try {

    console.log('CONTENT-TYPE =', req.headers['content-type']);
    console.log('BODY =', req.body);
    console.log('FILE =', req.file);
    console.log('FILES =', req.files);

    if (!isMultipartRequest(req)) {
      console.warn('Signup request is not multipart/form-data; profile file will not be parsed.');
    }

    validateSignupBody(req.body);

    const {
      business_name,
      activity,
      city,
      phone,
      email,
      nif,
      rc,
      password
    } = req.body;

    const normalizedEmail = normalizeEmail(email);

    const existingBusiness =
      await Business.findBusinessByEmail(normalizedEmail);

    if (existingBusiness) {
      throw createError(409, 'Email already exists');
    }

    const profilePhoto = getUploadedProfilePhoto(req);
    const profilePhotoUrl = profilePhoto
      ? `/uploads/profile-photos/${profilePhoto.filename}`
      : null;

    const hashedPassword = await bcrypt.hash(password, 10);

    const business = await Business.createBusiness({
      business_name,
      activity,
      city,
      phone,
      email: normalizedEmail,
      nif: isEmpty(nif) ? null : String(nif).trim(),
      rc: isEmpty(rc) ? null : String(rc).trim(),
      password: hashedPassword,
      profile_photo_url: profilePhotoUrl
    });

    res.status(201).json({
      message: 'Business account created successfully',
      data: {
        business: formatBusiness(req, business),
        token: createToken(business)
      }
    });

  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {

    const { email, password } = req.body;

    if (!email || !password) {
      throw createError(400, 'Email and password are required');
    }

    const business = await Business.findBusinessByEmail(
      normalizeEmail(email)
    );

    if (!business) {
      throw createError(401, 'Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      business.password
    );

    if (!isPasswordValid) {
      throw createError(401, 'Invalid email or password');
    }

    res.json({
      message: 'Login successful',
      data: {
        business: formatBusiness(req, {
          id: business.id,
          business_name: business.business_name,
          activity: business.activity,
          city: business.city,
          phone: business.phone,
          email: business.email,
          nif: business.nif,
          rc: business.rc,
          profile_photo_url: business.profile_photo_url
        }),
        token: createToken(business)
      }
    });

  } catch (error) {
    next(error);
  }
}

function getBusinessId(req) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw createError(400, 'Invalid business id');
  }

  return id;
}

function validateBusinessUpdateBody(body, profilePhoto) {
  const allowedFields = [
    'business_name',
    'activity',
    'city',
    'phone',
    'email',
    'password'
  ];
  const hasAtLeastOneField = allowedFields.some((field) => !isEmpty(body[field]));

  if (!hasAtLeastOneField && !profilePhoto) {
    throw createError(400, 'At least one business field or profile photo is required');
  }

  const businessData = {};

  for (const field of allowedFields) {
    if (!isEmpty(body[field])) {
      businessData[field] = String(body[field]).trim();
    }
  }

  if (businessData.email) {
    businessData.email = normalizeEmail(businessData.email);
  }

  return businessData;
}

async function getBusinessProfile(req, res, next) {
  try {
    const id = getBusinessId(req);
    const business = await Business.findBusinessById(id);

    if (!business) {
      throw createError(404, 'Business not found');
    }

    res.json({
      message: 'Business profile fetched successfully',
      data: {
        business: formatBusiness(req, business)
      }
    });
  } catch (error) {
    next(error);
  }
}

async function updateBusinessProfile(req, res, next) {
  try {
    const id = getBusinessId(req);
    const existingBusiness = await Business.findBusinessById(id);

    if (!existingBusiness) {
      throw createError(404, 'Business not found');
    }

    const profilePhoto = getUploadedProfilePhoto(req);
    const businessData = validateBusinessUpdateBody(req.body, profilePhoto);

    if (businessData.email) {
      const businessWithSameEmail = await Business.findBusinessByEmail(businessData.email);

      if (businessWithSameEmail && businessWithSameEmail.id !== id) {
        throw createError(409, 'Email already exists');
      }
    }

    if (businessData.password) {
      businessData.password = await bcrypt.hash(businessData.password, 10);
    }

    if (profilePhoto) {
      businessData.profile_photo_url = `/uploads/profile-photos/${profilePhoto.filename}`;
    }

    const business = await Business.updateBusiness(id, businessData);

    res.json({
      message: 'Business profile updated successfully',
      data: {
        business: formatBusiness(req, business)
      }
    });
  } catch (error) {
    next(error);
  }
}

async function getBusinessStatistics(req, res, next) {
  try {
    const id = getBusinessId(req);
    const business = await Business.findBusinessById(id);

    if (!business) {
      throw createError(404, 'Business not found');
    }

    res.json({
      message: 'Business statistics fetched successfully',
      data: Business.getBusinessStatistics(id)
    });
  } catch (error) {
    next(error);
  }
}

async function updateProfilePhoto(req, res, next) {
  try {
    const id = getBusinessId(req);
    const existingBusiness = await Business.findBusinessById(id);

    if (!existingBusiness) {
      throw createError(404, 'Business not found');
    }

    const profilePhoto = getUploadedProfilePhoto(req);

    if (!profilePhoto) {
      throw createError(400, 'Profile photo file is required');
    }

    const profilePhotoUrl = `/uploads/profile-photos/${profilePhoto.filename}`;
    const business = await Business.updateBusinessProfilePhoto(id, profilePhotoUrl);

    res.json({
      message: 'Profile photo updated successfully',
      data: {
        business: formatBusiness(req, business)
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  signup,
  login,
  getBusinessProfile,
  updateBusinessProfile,
  getBusinessStatistics,
  updateProfilePhoto
};
