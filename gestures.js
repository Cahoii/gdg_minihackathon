// Gesture recognition module
const GESTURES = {
    PEACE: 'peace',
    THUMBS_UP: 'thumbs_up',
    THUMBS_DOWN: 'thumbs_down',
    OPEN_PALM: 'open_palm',
    FIST: 'fist',
    ROCK: 'rock',
    NONE: 'none'
};

const GESTURE_INFO = {
    [GESTURES.PEACE]: { emoji: '✌️', label: 'Chụp ảnh', action: 'capture' },
    [GESTURES.THUMBS_UP]: { emoji: '👍', label: 'Lưu ảnh', action: 'save' },
    [GESTURES.THUMBS_DOWN]: { emoji: '👎', label: 'Xóa ảnh', action: 'delete' },
    [GESTURES.OPEN_PALM]: { emoji: '🖐️', label: 'Đổi Filter', action: 'next_filter' },
    [GESTURES.FIST]: { emoji: '✊', label: 'Bảng Filter', action: 'toggle_panel' },
    [GESTURES.ROCK]: { emoji: '🤟', label: 'Hiệu ứng!', action: 'confetti' },
};

function isFingerExtended(landmarks, finger) {
    // finger: 'thumb','index','middle','ring','pinky'
    const tips = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
    const pips = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
    const mcps = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };

    const tip = landmarks[tips[finger]];
    const pip = landmarks[pips[finger]];
    const mcp = landmarks[mcps[finger]];

    if (finger === 'thumb') {
        // Thumb: compare x distance from palm center
        const wrist = landmarks[0];
        const isRightHand = landmarks[5].x < landmarks[17].x;
        if (isRightHand) {
            return tip.x < pip.x;
        } else {
            return tip.x > pip.x;
        }
    }
    // Other fingers: tip is above pip (lower y = higher on screen)
    return tip.y < pip.y;
}

function recognizeGesture(landmarks) {
    if (!landmarks || landmarks.length < 21) return GESTURES.NONE;

    const thumb = isFingerExtended(landmarks, 'thumb');
    const index = isFingerExtended(landmarks, 'index');
    const middle = isFingerExtended(landmarks, 'middle');
    const ring = isFingerExtended(landmarks, 'ring');
    const pinky = isFingerExtended(landmarks, 'pinky');

    const extended = [thumb, index, middle, ring, pinky];
    const count = extended.filter(Boolean).length;

    // Peace: index + middle extended, others closed
    if (index && middle && !ring && !pinky) return GESTURES.PEACE;
    // Thumbs up: only thumb extended
    if (thumb && !index && !middle && !ring && !pinky) {
        const tipY = landmarks[4].y;
        const wristY = landmarks[0].y;
        if (tipY < wristY) return GESTURES.THUMBS_UP;
        return GESTURES.THUMBS_DOWN;
    }
    // Rock / ILY: index + pinky extended, middle + ring closed
    if (index && !middle && !ring && pinky) return GESTURES.ROCK;
    // Open palm: all 5 extended
    if (count >= 4 && index && middle && ring) return GESTURES.OPEN_PALM;
    // Fist: no fingers extended (or only thumb slightly)
    if (!index && !middle && !ring && !pinky) return GESTURES.FIST;

    return GESTURES.NONE;
}

window.GESTURES = GESTURES;
window.GESTURE_INFO = GESTURE_INFO;
window.recognizeGesture = recognizeGesture;
