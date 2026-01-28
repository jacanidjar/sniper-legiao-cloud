import shutil
import os
import sys

src = r"C:\Users\user\.gemini\antigravity\brain\2bdddf13-a7a6-4441-bee6-d68083a39d7d\uploaded_media_1769551643659.png"
dst = "logo.png"

print(f"Attempting copy from: {src}")
print(f"To: {os.path.abspath(dst)}")

if not os.path.exists(src):
    print("ERROR: Source file does not exist!")
    sys.exit(1)

try:
    shutil.copy2(src, dst)
    print("SUCCESS: File copied.")
    if os.path.exists(dst):
        print(f"VERIFIED: Destination file exists, size: {os.path.getsize(dst)}")
    else:
        print("ERROR: Copy said success but file missing?")
except Exception as e:
    print(f"ERROR: Exception during copy: {e}")
