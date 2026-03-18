const express = require('express');
const router = express.Router();
const { registerUser, loginUser, adminLogin, forgotPassword, verifyOTP, resetPassword, updateUserProfile, getUsers, updateUserStatus } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/admin-login', adminLogin);
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifyOTP);
router.post('/reset-password', resetPassword);
router.get('/users', protect, getUsers);
router.put('/users/:id', protect, updateUserStatus);
router.put('/profile', protect, updateUserProfile);

module.exports = router;
