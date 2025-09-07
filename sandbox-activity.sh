#!/bin/bash
# sandbox-activity.sh - Simulates realistic development activity for V8 heatmap testing

SANDBOX="/Users/grey/War/projects/uncan/sandbox"

echo "[V8 Activity] Starting sandbox file activity simulation..."
echo "[V8 Activity] Press Ctrl+C to stop"

# Ensure sandbox exists
if [ ! -d "$SANDBOX" ]; then
  echo "[V8 Activity] Creating sandbox directory..."
  mkdir -p "$SANDBOX"
fi

# Counter for activity
ACTIVITY_COUNT=0

# Function to simulate code editing
edit_files() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Simulating code edit..."
  
  # Edit main source file
  echo "// Edit #$ACTIVITY_COUNT at $(date '+%H:%M:%S')" >> "$SANDBOX/src/main.ts"
  sleep 0.2
  
  # Edit a component
  echo "// Component update #$ACTIVITY_COUNT" >> "$SANDBOX/src/components/Button.tsx"
  sleep 0.3
  
  # Edit a service
  echo "// Service modification #$ACTIVITY_COUNT" >> "$SANDBOX/src/services/api.ts"
}

# Function to simulate test runs
run_tests() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Simulating test run..."
  
  for i in {1..5}; do
    echo "// Test run #$ACTIVITY_COUNT.$i at $(date '+%H:%M:%S')" >> "$SANDBOX/tests/test$i.spec.ts"
    sleep 0.1
  done
}

# Function to simulate build process
build_project() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Simulating build..."
  
  # Create/update build output
  mkdir -p "$SANDBOX/dist"
  echo "// Build output #$ACTIVITY_COUNT at $(date '+%H:%M:%S')" > "$SANDBOX/dist/bundle.js"
  
  # Simulate multiple file processing
  for file in main Button api; do
    echo "// Processing $file..." >> "$SANDBOX/dist/bundle.js"
    sleep 0.05
  done
}

# Function to simulate documentation updates
update_docs() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Updating documentation..."
  
  echo "## Update #$ACTIVITY_COUNT - $(date '+%Y-%m-%d %H:%M:%S')" >> "$SANDBOX/docs/README.md"
  echo "Documentation changes..." >> "$SANDBOX/docs/README.md"
}

# Function to simulate git operations
git_activity() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Simulating git activity..."
  
  # Create temporary files to simulate git staging
  touch "$SANDBOX/.git-staging-$ACTIVITY_COUNT"
  sleep 0.2
  rm -f "$SANDBOX/.git-staging-$ACTIVITY_COUNT"
}

# Function to create new files occasionally
create_files() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Creating new files..."
  
  # Create a new component
  NEW_FILE="$SANDBOX/src/components/Feature$ACTIVITY_COUNT.tsx"
  echo "export const Feature$ACTIVITY_COUNT = () => { return <div>New Feature</div>; }" > "$NEW_FILE"
  
  # Create a new test
  NEW_TEST="$SANDBOX/tests/feature$ACTIVITY_COUNT.spec.ts"
  echo "test('Feature $ACTIVITY_COUNT', () => { expect(true).toBe(true); });" > "$NEW_TEST"
}

# Function to delete files occasionally
delete_files() {
  ACTIVITY_COUNT=$((ACTIVITY_COUNT + 1))
  echo "[V8 Activity #$ACTIVITY_COUNT] Cleaning up old files..."
  
  # Remove old feature files if they exist
  OLD_COUNT=$((ACTIVITY_COUNT - 10))
  if [ $OLD_COUNT -gt 0 ]; then
    rm -f "$SANDBOX/src/components/Feature$OLD_COUNT.tsx" 2>/dev/null
    rm -f "$SANDBOX/tests/feature$OLD_COUNT.spec.ts" 2>/dev/null
  fi
}

# Main activity loop
echo "[V8 Activity] Activity simulation started. Watch the heatmap!"
echo "[V8 Activity] Different activities will create different heat patterns..."

while true; do
  # Vary the activity pattern
  PATTERN=$((RANDOM % 6))
  
  case $PATTERN in
    0)
      edit_files
      sleep 2
      ;;
    1)
      run_tests
      sleep 3
      ;;
    2)
      build_project
      sleep 4
      ;;
    3)
      update_docs
      sleep 2
      ;;
    4)
      # Burst of activity
      echo "[V8 Activity] Burst mode - rapid changes!"
      for i in {1..5}; do
        edit_files
        sleep 0.5
      done
      sleep 3
      ;;
    5)
      # Occasional file creation/deletion
      if [ $((RANDOM % 2)) -eq 0 ]; then
        create_files
      else
        delete_files
      fi
      sleep 2
      ;;
  esac
  
  # Random pause between activities
  PAUSE=$((RANDOM % 3 + 1))
  echo "[V8 Activity] Waiting $PAUSE seconds..."
  sleep $PAUSE
done