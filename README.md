# Road Accident Detection and Emergency Response 

An AI-powered student prototype for detecting road accidents in uploaded video and presenting alerts in a control-room dashboard. A YOLOv8 model analyzes video frames; a Node.js backend saves confirmed detections and broadcasts them to a browser dashboard with a map and incident history.

> This is a demonstration prototype, not an emergency response service. It does not contact emergency services or obtain GPS coordinates from uploaded video. The location is selected by the user.

## Contributors

- [Tamanesh Das](https://github.com/tamanesh13)
- [Sumanta Singha](https://github.com/SUMANTA8900)
- [Ayan Biswas](https://github.com/Ayan45-18)
- [Argha Dhang] (https://github.com/ArghaDhang)

## Features

- Upload a road video and select its location on a map.
- Analyze sampled frames with a trained YOLOv8 accident-detection model.
- Save detected incidents and an annotated evidence image.
- Broadcast live alerts to connected dashboards using Socket.IO.
- Display registered responders and straight lines to their locations.
- View saved incident history and show a saved location on the map.

## How it works

1. The user selects a location and uploads a video in the dashboard.
2. The Node.js backend forwards the video to the Python AI service.
3. The model analyzes every third frame at a confidence threshold of 0.60. Three consecutive sampled frames must contain an accident detection to confirm it.
4. The AI service saves an annotated evidence image. The backend records the incident in MongoDB and sends a live alert to the dashboard.

## Technology

| Component | Technology |
| --- | --- |
| AI service | Python, FastAPI, Ultralytics YOLOv8, OpenCV, PyTorch |
| Backend | Node.js, Express, Mongoose, Socket.IO, Multer, Axios |
| Database | MongoDB |
| Dashboard | HTML, JavaScript, Tailwind CSS, Leaflet, OpenStreetMap |

## Project structure

```text
accident-response-project/
├── ai-engine/
│   ├── main.py             # Video analysis API
│   ├── train.py            # Model training script
│   ├── requirements.txt    # Python dependencies
│   └── runs/detect/accident_model-5/weights/best.pt
├── control-backend/
│   ├── server.js           # HTTP and Socket.IO server
│   ├── db.js               # MongoDB models
│   └── package.json        # Node.js dependencies
├── dashboard-frontend/
│   ├── index.html
│   └── app.js
└── dataset/
    ├── data.yaml
    ├── train/              # images/ and labels/
    ├── valid/              # images/ and labels/
    └── test/               # images/ and labels/
```

The AI service requires the trained model at the `best.pt` path shown above. Ensure it is available after cloning; the application cannot start without it. Training additionally requires `ai-engine/yolov8n.pt` and the dataset.

## Requirements

- Python 3.10, 3.11, or 3.12 and pip
- Node.js and npm
- A running MongoDB server
- A modern web browser
- Internet access for the dashboard's CDN libraries and OpenStreetMap tiles
- The trained model file at the path listed above

Python packages are listed in `ai-engine/requirements.txt`. Backend dependencies are listed in `control-backend/package.json`.

## Setup on Windows

Run these commands from a PowerShell terminal in the project root. Replace the example path with the location of your clone.

```powershell
cd "C:\path\to\accident-response-project"
cd ai-engine
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

In a separate terminal, install the backend dependencies:

```powershell
cd "C:\path\to\accident-response-project\control-backend"
npm install
```

Create `control-backend/.env` with the following local settings:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/accident_db
AI_SERVICE_URL=http://localhost:8000
```

Start MongoDB using your installation's service or server configuration. The backend seeds a sample hospital and police station only when its responder collection is empty.

## Run the prototype

Use separate terminals and keep them open. Start MongoDB first.

**AI service:**

```powershell
cd "D:\AIML mini project\accident-response-project\ai-engine"
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The API documentation is available at http://localhost:8000/docs.

**Backend:**

```powershell
cd "D:\AIML mini project\accident-response-project\control-backend"
node server.js
```

**Dashboard:**

```powershell
cd "D:\AIML mini project\accident-response-project\dashboard-frontend"
python -m http.server 5500 --bind 127.0.0.1
```

Open http://localhost:5500. The dashboard currently expects the backend at `http://localhost:3000`; update `API_BASE` in `dashboard-frontend/app.js` if that address changes.

## Demonstration

1. Select the location by clicking the map or dragging the pin.
2. Choose a short video and select **Analyze Video**.
3. For a confirmed detection, inspect the live alert, evidence image, location, and responder markers.
4. Open **Show / Hide Saved History** to view saved incidents.

`ai-engine/demo_accident.mp4`, if included with your copy, is a simulated test clip made from a still dataset image. It demonstrates the workflow, not performance on moving CCTV footage. Run the dashboard before uploading to observe a live alert.

## Dataset and training

The dataset contains 15,510 images and YOLO-format annotations: 13,575 training, 1,308 validation, and 627 test images. Classes are `0: accident`, `1: fire`, and `2: vehicle`. The application triggers accident alerts only for class 0.

The export describes 416 × 416 preprocessing and salt-and-pepper noise augmentation. `train.py` configures YOLOv8n training with image size 640 and 50 requested epochs. The saved results file for `accident_model-5` contains 10 epochs; the configured epoch count should not be interpreted as completed training.

To start a new training run from the AI directory:

```powershell
python train.py
```

Training produces a separate output directory; `main.py` must point to the intended trained weights before those weights are used by the service.

Dataset: [Incident Detection and Classification, version 2](https://universe.roboflow.com/originaldataset-671hx/incident-detection-and-classification-bizi3/dataset/2).

## Current limitations

- The backend attaches all registered responders; it does not calculate the nearest responder or dispatch anyone.
- Map lines are straight visual connections, not road routes.
- Uploaded temporary videos are not automatically removed by the backend.
- Input validation and error reporting need improvement; an error may appear as a no-accident result in the dashboard.
- Detection accuracy and reliability on real-world footage have not been established by the sample demo.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | Backend `/api/upload-video` | Accept a video and selected coordinates for analysis |
| GET | Backend `/api/history` | Retrieve saved incidents |
| POST | AI service `/api/analyze` | Analyze an uploaded video |

The backend emits the Socket.IO `new_accident` event after saving a detected incident.

## GitHub upload notes

Use this file as `README.md` in the repository root. Avoid committing `.env`, virtual environments, `node_modules`, temporary uploads, and generated evidence. Dataset images and model weights can be large; verify their size and distribution permissions and use suitable storage if they are not included in the repository. Do not remove the dataset attribution when distributing it.
