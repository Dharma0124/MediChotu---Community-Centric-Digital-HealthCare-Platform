import os
from pathlib import Path

# Define the root directory for the project
root_dir = "Health-Care-Management-System"

# A list of all directories to be created
dirs_to_create = [
    # Backend directories
    os.path.join(root_dir, "backend/src/main/java/com/yourproject/healthcare/controller"),
    os.path.join(root_dir, "backend/src/main/java/com/yourproject/healthcare/model"),
    os.path.join(root_dir, "backend/src/main/java/com/yourproject/healthcare/repository"),
    os.path.join(root_dir, "backend/src/main/java/com/yourproject/healthcare/service"),
    os.path.join(root_dir, "backend/src/main/resources"),
    os.path.join(root_dir, "backend/src/test/java"),

    # Frontend directories
    os.path.join(root_dir, "frontend/public"),
    os.path.join(root_dir, "frontend/src/assets/styles"),
    os.path.join(root_dir, "frontend/src/components/chatbot"),
    os.path.join(root_dir, "frontend/src/pages"),
    os.path.join(root_dir, "frontend/src/services"),
]

# A list of all empty files to be created
files_to_create = [
    # Backend files
    os.path.join(root_dir, "backend/pom.xml"),
    os.path.join(root_dir, "backend/src/main/resources/application.properties"),
    os.path.join(root_dir, "backend/src/main/java/com/yourproject/healthcare/HealthcareApplication.java"),

    # Frontend files
    os.path.join(root_dir, "frontend/.gitignore"),
    os.path.join(root_dir, "frontend/package.json"),
    os.path.join(root_dir, "frontend/README.md"),
    os.path.join(root_dir, "frontend/public/index.html"),
    os.path.join(root_dir, "frontend/src/App.js"),
    os.path.join(root_dir, "frontend/src/index.js"),
    os.path.join(root_dir, "frontend/src/assets/styles/main.css"),
    os.path.join(root_dir, "frontend/src/components/chatbot/Chatbot.js"),
    os.path.join(root_dir, "frontend/src/pages/HomePage.js"),
    os.path.join(root_dir, "frontend/src/pages/LoginPage.js"),
    os.path.join(root_dir, "frontend/src/services/api.js"),
]

# Create all directories
for dir_path in dirs_to_create:
    os.makedirs(dir_path, exist_ok=True)
    print(f"Created directory: {dir_path}")

# Create all empty files
for file_path in files_to_create:
    Path(file_path).touch()
    print(f"Created file: {file_path}")

print("\n✅ Project structure created successfully!")