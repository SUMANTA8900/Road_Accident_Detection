# Hospital and police locations

Edit `hospitals.json` for hospitals and `police-stations.json` for police stations. Each entry needs a unique name within its type, the appropriate type (`hospital` or `police`), and numeric latitude and longitude. Add a comma between entries, but not after the last entry:

```json
{ "name": "Example Hospital", "type": "hospital", "lat": 22.72, "lng": 88.49 }
```

Save the file, then restart the Node backend. On startup, missing name-and-type combinations are inserted into MongoDB without deleting existing records or incident history. Existing database records are not updated or removed when a JSON entry is edited or removed. Avoid renaming entries: a new name creates a new record. Check the backend terminal for validation or database errors.

The older `responder-locations.json` is retained as a backup and is no longer read by the backend. Add new locations to the two separate files instead.

Nearest selection currently considers all valid hospital and police records already in MongoDB, including older demo records, not only entries in this file. Distances are straight-line estimates, not driving routes. The supplied coordinates are demo data and have not been verified for emergency use.
