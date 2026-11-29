import "dotenv/config";
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import seedDatabase from "./config/seed.js";
import createApp from "./app.js";

const port = process.env.PORT || 4000;
const app = createApp();

const startServer = async () => {
  try {
    await connectDB();
    await seedDatabase();
    if (process.env.CLOUDINARY_NAME && process.env.CLOUDINARY_API_KEY) {
      connectCloudinary();
    }
    app.listen(port, () => console.log("Server Started on port", port));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
