import express from "express";
import multer from "multer";
import sharp from "sharp";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = 3000;

// Ensure upload directory exists
const uploadDir = path.join(__dirname, "../public/uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

// Upload endpoint
app.post("/upload", upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }
  res.json({ filename: req.file.filename });
});

// Posterize endpoint
app.post("/posterize", async (req, res) => {
  const { filename, thresholds, colors, contrast } = req.body;

  if (!filename) {
    return res.status(400).json({ error: "Filename required" });
  }

  const inputPath = path.join(__dirname, "../public/uploads", filename);
  const outputPath = path.join(__dirname, "../public/uploads", "output.png");

  // Apply grayscale and contrast before quantization
  const image = sharp(inputPath).greyscale().linear(contrast ?? 1, 0);
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });

  const t1 = thresholds[0];
  const t2 = thresholds[1];
  const [c1, c2, c3] = colors.map(hexToRgb);

  const out = Buffer.alloc(info.width * info.height * 3); // RGB output

  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    let color;
    if (v < t1) {
      color = c1;
    } else if (v < t2) {
      color = c2;
    } else {
      color = c3;
    }
    out[i * 3] = color.r;
    out[i * 3 + 1] = color.g;
    out[i * 3 + 2] = color.b;
  }

  await sharp(out, {
    raw: { width: info.width, height: info.height, channels: 3 },
  }).toFile(outputPath);

  res.json({ output: "output.png" });
});

function hexToRgb(hex: string) {
  const bigint = parseInt(hex.slice(1), 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255,
  };
}

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
