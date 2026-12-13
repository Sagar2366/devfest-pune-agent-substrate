# Rebuilding the deck

    python3 gen_v4.py                 # v4_head.js + v5_body.js + parts.json -> build_v5.js
    node build_v5.js deck.pptx        # pptxgenjs
    python3 postprocess.py deck.pptx  # Morph, Yolo puppet animations, click builds, timed notes, hidden backup slide

Objects that should move between slides share a "!!name" (PowerPoint Morph).
Shapes named "bN-..." appear on click N. Notes start with "[N s]" (seconds); "[0 s]" hides the slide.
Assets: bg/ (DevFest Pune frames from the original deck), assets/ (Yolo body + puppets from the
project's SVG, Google blog diagram, ate.dev demo video).
Speaker notes live in notes.json (keyed by slide title; [seconds, text] per occurrence).
