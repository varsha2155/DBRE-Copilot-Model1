from fastapi import FastAPI
import yaml
from pathlib import Path

app = FastAPI()

# Load DB config
config_path = Path(__file__).parent / "config.yaml"
with open(config_path, "r") as f:
    config = yaml.safe_load(f)

@app.get("/")
def read_root():
    return {"message": "FastAPI server is running!"}

@app.get("/databases")
def get_databases():
    return config["databases"]
