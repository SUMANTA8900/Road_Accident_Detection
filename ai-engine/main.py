# import os
# import cv2
# import uuid

# from fastapi import FastAPI, UploadFile, File
# from fastapi.responses import JSONResponse
# from ultralytics import YOLO

# app = FastAPI(title="Hybrid Accident Detection API")

# # Your newly trained model
# model = YOLO("runs/detect/accident_model-5/weights/best.pt")

# EVIDENCE_DIR = "../control-backend/uploads"
# os.makedirs(EVIDENCE_DIR, exist_ok=True)


# @app.post("/api/analyze")
# async def analyze_video(file: UploadFile = File(...)):
#     temp_video = f"temp_{uuid.uuid4().hex}.mp4"

#     with open(temp_video, "wb") as buffer:
#         buffer.write(await file.read())

#     cap = cv2.VideoCapture(temp_video)
#     accident_detected = False
#     evidence_image = None

#     # Analyze one out of every five frames for faster CPU processing
#     FRAME_SKIP = 5
#     frame_number = 0

#     while cap.isOpened():
#         success, frame = cap.read()

#         if not success:
#             break

#         frame_number += 1

#         if frame_number % FRAME_SKIP != 0:
#             continue

#         # Detect objects in the current frame
#         results = model(frame, verbose=False, conf=0.60)

#         if results[0].boxes is None:
#             continue

#         boxes = results[0].boxes.xyxy.cpu().numpy()
#         classes = results[0].boxes.cls.cpu().numpy()
#         confidences = results[0].boxes.conf.cpu().numpy()

#         for i, box in enumerate(boxes):
#             cls_id = int(classes[i])
#             confidence = float(confidences[i])

#             # Dataset class 0 = accident
#             if cls_id == 0 and confidence >= 0.60:
#                 accident_detected = True

#                 cv2.rectangle(
#                     frame,
#                     (int(box[0]), int(box[1])),
#                     (int(box[2]), int(box[3])),
#                     (0, 0, 255),
#                     3
#                 )

#                 cv2.putText(
#                     frame,
#                     f"ACCIDENT DETECTED ({confidence:.0%})",
#                     (int(box[0]), int(box[1]) - 10),
#                     cv2.FONT_HERSHEY_SIMPLEX,
#                     0.8,
#                     (0, 0, 255),
#                     2
#                 )

#                 evidence_image = f"evidence_{uuid.uuid4().hex}.jpg"

#                 cv2.imwrite(
#                     os.path.join(EVIDENCE_DIR, evidence_image),
#                     frame
#                 )

#                 break

#         # Stop once an accident is found; this makes response much faster
#         if accident_detected:
#             break

#     cap.release()

#     if os.path.exists(temp_video):
#         os.remove(temp_video)

#     if accident_detected:
#         return JSONResponse({
#             "status": "accident_detected",
#             "severity": "High",
#             "evidence": f"/uploads/{evidence_image}"
#         })

#     return JSONResponse({"status": "no_accident"})


# if __name__ == "__main__":
#     import uvicorn

#     uvicorn.run(app, host="0.0.0.0", port=8000)



import os
import cv2
import uuid
from pathlib import Path

from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse
from ultralytics import YOLO

app = FastAPI(title="Hybrid Accident Detection API")

BASE_DIR = Path(__file__).resolve().parent

MODEL_PATH = BASE_DIR / "runs" / "detect" / "accident_model-5" / "weights" / "best.pt"

EVIDENCE_DIR = BASE_DIR.parent / "control-backend" / "uploads"
EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

# Change this folder only if you copied the Colab model elsewhere.
model = YOLO(str(MODEL_PATH))

FRAME_SKIP = 3
CONFIDENCE_THRESHOLD = 0.60
REQUIRED_CONFIRMATIONS = 3


@app.post("/api/analyze")
async def analyze_video(file: UploadFile = File(...)):
    temp_video = BASE_DIR / f"temp_{uuid.uuid4().hex}.mp4"
    cap = None

    accident_detected = False
    evidence_image = None
    frame_number = 0
    consecutive_accident_frames = 0

    try:
        with open(temp_video, "wb") as buffer:
            buffer.write(await file.read())

        cap = cv2.VideoCapture(str(temp_video))

        if not cap.isOpened():
            return JSONResponse(
                {"status": "error", "message": "Invalid or unsupported video file."},
                status_code=400
            )

        while cap.isOpened():
            success, frame = cap.read()

            if not success:
                break

            frame_number += 1

            # Process only every third frame for faster analysis
            if frame_number % FRAME_SKIP != 0:
                continue

            results = model(
                frame,
                verbose=False,
                conf=CONFIDENCE_THRESHOLD
            )

            if results[0].boxes is None:
                consecutive_accident_frames = 0
                continue

            boxes = results[0].boxes.xyxy.cpu().numpy()
            classes = results[0].boxes.cls.cpu().numpy()
            confidences = results[0].boxes.conf.cpu().numpy()

            detected_box = None
            detected_confidence = 0

            for i, box in enumerate(boxes):
                class_id = int(classes[i])
                confidence = float(confidences[i])

                # Dataset class 0 = accident
                if class_id == 0 and confidence >= CONFIDENCE_THRESHOLD:
                    detected_box = box
                    detected_confidence = confidence
                    break

            if detected_box is None:
                consecutive_accident_frames = 0
                continue

            consecutive_accident_frames += 1

            # Confirm only after three sampled frames detect an accident
            if consecutive_accident_frames < REQUIRED_CONFIRMATIONS:
                continue

            accident_detected = True

            cv2.rectangle(
                frame,
                (int(detected_box[0]), int(detected_box[1])),
                (int(detected_box[2]), int(detected_box[3])),
                (0, 0, 255),
                3
            )

            cv2.putText(
                frame,
                f"ACCIDENT CONFIRMED ({detected_confidence:.0%})",
                (int(detected_box[0]), int(detected_box[1]) - 10),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                (0, 0, 255),
                2
            )

            evidence_image = f"evidence_{uuid.uuid4().hex}.jpg"

            cv2.imwrite(
                str(EVIDENCE_DIR / evidence_image),
                frame
            )

            break

    except Exception as error:
        print("AI processing error:", error)

        return JSONResponse(
            {"status": "error", "message": "Video processing failed."},
            status_code=500
        )

    finally:
        if cap is not None:
            cap.release()

        if temp_video.exists():
            os.remove(temp_video)

    if accident_detected:
        return JSONResponse({
            "status": "accident_detected",
            "severity": "High",
            "evidence": f"/uploads/{evidence_image}"
        })

    return JSONResponse({"status": "no_accident"})


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)