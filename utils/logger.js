import winston from "winston";

const { combine, timestamp, printf, colorize, errors } = winston.format;

// شكل الرسالة في ملفات الـ log: [التوقيت] [المستوى]: الرسالة
const logFormat = printf(({ level, message, timestamp, stack }) => {
  return `[${timestamp}] [${level.toUpperCase()}]: ${stack || message}`;
});

const logger = winston.createLogger({
  level: "info",
  format: combine(
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    errors({ stack: true }), // يلتقط الـ stack trace لو الممرر كان Error object
    logFormat
  ),
  transports: [
    // كل حاجة (info وما فوقها) في ملف عام
    new winston.transports.File({ filename: "logs/combined.log" }),
    // الأخطاء بس في ملف منفصل عشان تلاقيها بسرعة
    new winston.transports.File({ filename: "logs/error.log", level: "error" }),
  ],
});

// في بيئة التطوير (مش production)، اطبع كمان في الـ console بألوان
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: combine(colorize(), timestamp({ format: "HH:mm:ss" }), logFormat),
    })
  );
}

export default logger;