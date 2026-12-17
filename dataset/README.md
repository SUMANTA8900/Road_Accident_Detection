# Accident Response System Dataset

This dataset supports training and evaluating the project's YOLO accident detection model. It contains 15,510 images in YOLO format.

| Split | Images |
| --- | ---: |
| Train | 13,575 |
| Validation | 1,308 |
| Test | 627 |

Each split has `images` and matching `labels` folders. `data.yaml` defines the paths and classes: 0 = accident, 1 = fire, 2 = vehicle.

The export was resized to 416 x 416 pixels and includes salt-and-pepper noise augmentation. The training configuration uses an input size of 640 pixels.

Dataset: [Incident Detection and Classification, version 2](https://universe.roboflow.com/originaldataset-671hx/incident-detection-and-classification-bizi3/dataset/2).