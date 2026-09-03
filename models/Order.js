import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  name: { type: String, required: true },
  image: { type: String },
  price: { type: Number, required: true },
  qty: { type: Number, required: true },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  orderItems: [orderItemSchema],
  shippingInfo: {
    firstName: { type: String, required: true },
    lastName:  { type: String, required: true },
    email:     { type: String, required: true },
    phone:     { type: String, required: true },
    address:   { type: String, required: true },
    city:      { type: String, required: true },
  },
  paymentMethod: { type: String, enum: ["cod", "card", "vodafone"], required: true },
  subtotal: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  shipping: { type: Number, default: 0 },
  total:    { type: Number, required: true },
  pointsEarned: { type: Number, default: 0 },
  pointsUsed: { type: Number, default: 0 },
  pointsRevoked: { type: Boolean, default: false },
  status:   { type: String, enum: ["processing", "shipped", "delivered", "cancelled", "returned"], default: "processing" },
}, { timestamps: true });

const Order = mongoose.model("Order", orderSchema);
export default Order;