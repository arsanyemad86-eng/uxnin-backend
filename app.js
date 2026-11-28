import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createStream } from 'rotating-file-stream';
import fs from 'fs';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from './utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const swaggerDocument = YAML.load(path.join(__dirname, 'swagger.yaml'));
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import { generalLimiter } from './middleware/rateLimiter.js';
import couponRoutes from './routes/couponRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import loyaltyRoutes from './routes/loyaltyRoutes.js';

const app = express();

// كل طلب HTTP بيتسجل في logs/access.log، وبيتدوّر لما يوصل 5 MB (آخر 5 ملفات مضغوطة)
const accessLogStream = createStream('access.log', {
  path: path.join(__dirname, 'logs'),
  size: '5M',
  maxFiles: 5,
  compress: 'gzip',
});
app.use(morgan('combined', { stream: accessLogStream }));

// في بيئة التطوير، اطبع كمان نسخة مختصرة وملونة في الـ console
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

app.use(helmet());
app.use(cors());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use(express.json());
app.use(generalLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/loyalty', loyaltyRoutes);

app.get('/', (req, res) => {
  res.send('UXNIN Backend is running ✅');
});

// Global error handler — يمسك أي error يوصله من أي controller عن طريق next(error)
app.use((err, req, res, next) => {
  logger.error(`${err.message} — ${req.method} ${req.originalUrl}\n${err.stack}`);
  res.status(err.statusCode || 500).json({ message: err.message || "خطأ في السيرفر" });
});

export default app;