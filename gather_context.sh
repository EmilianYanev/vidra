#!/bin/bash

OUTPUT_FILE="llm_context.txt"

# Clear the output file if it already exists
> "$OUTPUT_FILE"

echo "Gathering project context into $OUTPUT_FILE..."

# 1. Print the directory tree at the top of the file
echo "========================================" >> "$OUTPUT_FILE"
echo "DIRECTORY STRUCTURE" >> "$OUTPUT_FILE"
echo "========================================" >> "$OUTPUT_FILE"
find . \
    ! -path "*/venv*" \
    ! -path "*/node_modules*" \
    ! -path "*/.git*" \
    ! -path "*/__pycache__*" \
    ! -path "*/supabase/.temp*" \
    ! -path "*/.vercel*" \
    | sort >> "$OUTPUT_FILE"
echo -e "\n\n" >> "$OUTPUT_FILE"

# 2. Append the contents of all relevant text/code files
find . -type f \
    ! -path "*/venv*" \
    ! -path "*/node_modules*" \
    ! -path "*/.git*" \
    ! -path "*/__pycache__*" \
    ! -path "*/supabase/.temp*" \
    ! -path "*/.vercel*" \
    ! -name "*.png" \
    ! -name "*.svg" \
    ! -name "*.pyc" \
    ! -name "package-lock.json" \
    ! -name "$OUTPUT_FILE" \
    ! -name "gather_context.sh" \
    | sort | while read -r file; do
        echo "========================================" >> "$OUTPUT_FILE"
        echo "File: $file" >> "$OUTPUT_FILE"
        echo "========================================" >> "$OUTPUT_FILE"
        cat "$file" >> "$OUTPUT_FILE"
        echo -e "\n\n" >> "$OUTPUT_FILE"
done

echo "Done! You can now copy the contents of $OUTPUT_FILE."