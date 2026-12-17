from ultralytics import YOLO

# Load the base model
model = YOLO('yolov8n.pt')

# Train the model pointing to the data.yaml in your dataset folder
results = model.train(
    data='../dataset/data.yaml', 
    epochs=50, 
    imgsz=640,
    name='accident_model'
)