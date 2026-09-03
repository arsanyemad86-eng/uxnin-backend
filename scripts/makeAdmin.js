import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.js';

dotenv.config();

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const result = await User.findOneAndUpdate(
    { email: 'loyaltytest@test.com' },
    { isAdmin: true },
    { returnDocument: 'after' }
  );

  if (result) {
    console.log(`✅ ${result.email} بقى admin دلوقتي`);
  } else {
    console.log('❌ اليوزر مش موجود');
  }

  await mongoose.disconnect();
};

run();