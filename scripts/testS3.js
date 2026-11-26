import { uploadImage, deleteImage } from "../config/s3.js";

const fakeFile = {
  mimetype: "image/png",
  buffer: Buffer.from("test-upload-from-uxnin-backend"),
};

try {
  const key = await uploadImage(fakeFile, "tests");
  console.log("Upload OK, key:", key);

  await deleteImage(key);
  console.log("Delete OK");
} catch (err) {
  console.error("S3 test failed:", err.name, "-", err.message);
}