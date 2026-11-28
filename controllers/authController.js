import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import sendEmail from '../utils/sendEmail.js';
import logger from '../utils/logger.js';

export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'الرجاء إدخال كل البيانات' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'البريد الإلكتروني مستخدم بالفعل' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    res.status(201).json({
      _id: newUser._id,
      name: newUser.name,
      email: newUser.email,
    });
  } catch (error) {
    logger.error(`registerUser failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'الرجاء إدخال البريد الإلكتروني وكلمة المرور' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'بيانات الدخول غير صحيحة' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'بيانات الدخول غير صحيحة' });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      token,
  });
  } catch (error) {
    logger.error(`loginUser failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};

export const getProfile = async (req, res) => {
  res.status(200).json(req.user);
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'الرجاء إدخال البريد الإلكتروني' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'لا يوجد حساب بهذا البريد الإلكتروني' });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');

    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000; // 15 دقيقة
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/#/reset-password/${resetToken}`;

    const html = `
      <p>لإعادة تعيين كلمة المرور الخاصة بك، اضغط على الرابط التالي (صالح لمدة 15 دقيقة):</p>
      <a href="${resetUrl}">${resetUrl}</a>
      <p>لو مطلبتش إعادة تعيين كلمة المرور، تجاهل هذا الإيميل.</p>
    `;

    try {
      await sendEmail({
        email: user.email,
        subject: 'إعادة تعيين كلمة المرور - UXNIN Store',
        html,
      });
      res.status(200).json({ message: 'تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني' });
        } catch (emailError) {
          logger.error(`forgotPassword email failed for ${user.email}: ${emailError.message}\n${emailError.stack}`);
          user.resetPasswordToken = undefined;
          user.resetPasswordExpire = undefined;
          await user.save();
          res.status(500).json({ message: 'فشل إرسال الإيميل، حاول مرة أخرى' });
        }
  } catch (error) {
    logger.error(`forgotPassword failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ message: 'الرجاء إدخال كلمة المرور الجديدة' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'رابط إعادة التعيين غير صالح أو منتهي الصلاحية' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({ message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (error) {
    logger.error(`resetPassword failed: ${error.message}\n${error.stack}`);
    res.status(500).json({ message: 'حدث خطأ في السيرفر', error: error.message });
  }
};