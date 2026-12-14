// Web interaction code adapted from chazmball.com, HammondCharacter-MhexWGwI.js.
// The model, run cycle and face clips are served with the site.
import "./stage.css";
import {
  Mesh,
  Texture,
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Quaternion,
  Vector3,
  Box3,
  SRGBColorSpace,
  ACESFilmicToneMapping,
  AmbientLight,
  DirectionalLight,
  CanvasTexture,
  MathUtils,
  SkinnedMesh,
  MeshStandardMaterial,
  Group,
  AnimationMixer,
  LoopRepeat,
  LoopOnce,
  Bone,
  AnimationClip,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import model from "./hammond.glb?url";
import expression from "./hammond-face-005576.glb?url";
import idle from "./hammond-face-idle-005745.glb?url";

// Only blend the face tracks. Full-body tracks would override the run and drag poses.
const expressionTracks =
  /^(InnerBrow|OuterBrow|BrowMid|LowerFace|UpperTeeth|Flesh|UpperLip|LowerLip|MouthCorner|Jaw|Chin|Tongue|Nose|bone_13D3|bone_13D4|bone_13D5|bone_13E4)/;
const idleTracks =
    /^(InnerBrow|OuterBrow|BrowMid|LidCorner|LowerLid|UpperLid|EyeMask|LowerFace|UpperTeeth|Flesh|UpperLip|LowerLip|MouthCorner|Jaw|Chin|Tongue|Nose|bone_13D3|bone_13D4|bone_13D5|bone_13E4)/,
  HALF_HEIGHT = 1,
  MAX_SPEED = 0.82,
  FOLLOW_DISTANCE = 0.14,
  STIFFNESS = 17,
  DAMPING = 7.4,
  GROUND = -0.975,
  FLOOR_OFFSET = 0,
  GRAVITY = -9.8,
  LANDING_TIME = 0.16,
  DRAG_GRAVITY = 1450,
  DRAG_FRICTION = 0.982,
  SOLVER_STEPS = 12;

function disposeScene(root) {
  root.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof Texture) {
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}

function getScale() {
  return (window.innerWidth < 640 ? 0.525 : window.innerWidth < 1000 ? 0.6 : 0.675) * 0.5;
}

export function mount(stage) {
  let renderer;
  try {
    renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true,
    });
  } catch {
    return;
  }
  let disposed = false,
    frame = 0;
  let runMixer = null,
    runAction = null,
    faceMixer = null,
    idleAction = null,
    rig = null,
    body = null,
    pivot = null,
    head = null,
    neck = null,
    spine = null,
    leftEar = null,
    rightEar = null,
    leftEye = null,
    rightEye = null,
    pelvis = null,
    leftHip = null,
    rightHip = null,
    leftKnee = null,
    rightKnee = null,
    leftFoot = null,
    rightFoot = null,
    leftToe = null,
    rightToe = null,
    leftArm = null,
    rightArm = null,
    leftElbow = null,
    rightElbow = null,
    leftClavicle = null,
    rightClavicle = null,
    leftWrist = null,
    rightWrist = null,
    leftFinger = null,
    rightFinger = null;
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 20),
    facing = new Quaternion(),
    headTilt = new Quaternion(),
    neckTilt = new Quaternion(),
    headTurn = new Quaternion(),
    neckTurn = new Quaternion(),
    eyeTilt = new Quaternion(),
    eyeTurn = new Quaternion(),
    aimDelta = new Quaternion(),
    parentWorld = new Quaternion(),
    inverseParent = new Quaternion(),
    localDelta = new Quaternion(),
    desiredRotation = new Quaternion(),
    lean = new Quaternion(),
    earTiltL = new Quaternion(),
    earTiltR = new Quaternion(),
    pose = new Quaternion(),
    armTilt = new Quaternion(),
    footTilt = new Quaternion(),
    parentRotation = new Quaternion(),
    modelRotation = new Quaternion(),
    armRest = new Map(),
    footRest = new Map(),
    toeRest = new Map(),
    footUp = new Map(),
    restRotations = new Map(),
    restPositions = new Map(),
    restScales = new Map(),
    axisX = new Vector3(1, 0, 0),
    axisY = new Vector3(0, 1, 0),
    axisZ = new Vector3(0, 0, 1),
    modelX = new Vector3(),
    modelY = new Vector3(),
    tiltAxis = new Vector3(),
    upAxis = new Vector3(),
    headPosition = new Vector3(),
    origin = new Vector3(),
    end = new Vector3(),
    currentAxis = new Vector3(),
    targetAxis = new Vector3(),
    toeL = new Vector3(),
    toeR = new Vector3(),
    fingerPosition = new Vector3(),
    palm = new Vector3(),
    targetPoint = new Vector3(),
    projection = new Vector3(),
    bounds = new Box3();
  // Start in the left margin so the first frame leaves the résumé readable.
  const gutter = document.querySelector("main").getBoundingClientRect().left;
  let width = window.innerWidth,
    height = window.innerHeight,
    halfWidth = HALF_HEIGHT * (width / height),
    scale = getScale(),
    positionZ = worldZ(Math.max(gutter / 2, height * scale * 0.26)),
    targetZ = positionZ,
    speedZ = 0,
    previousSpeed = 0,
    lookPitch = 0,
    lookYaw = 0,
    runWeight = 0,
    pointerX = screenX(positionZ),
    pointerY = height * 0.38,
    tracking = false,
    turn = 0,
    visible = !document.hidden,
    lastTime = performance.now(),
    elapsed = 0,
    positionY = GROUND,
    speedY = 0,
    state = "grounded",
    airWeight = 0,
    landingTime = 0,
    side = null,
    drag = null,
    pointerId = null,
    bodyAngle = 0,
    throwZ = 0,
    throwY = 0,
    contact = 0,
    leftPlant = 1,
    rightPlant = 1;
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.domElement.className = "companion-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.appendChild(renderer.domElement);
  camera.position.set(5, 0, 0);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  scene.add(new AmbientLight(16773861, 1.15));
  const keyLight = new DirectionalLight(16766125, 4.9);
  keyLight.position.set(5, 6, 4);
  scene.add(keyLight);
  const fillLight = new DirectionalLight(11127277, 1.35);
  fillLight.position.set(3, 2, -5);
  scene.add(fillLight);
  const rimLight = new DirectionalLight(16760192, 1.55);
  rimLight.position.set(-4, 4, 3);
  scene.add(rimLight);
  const bounceLight = new DirectionalLight(16770767, 0.65);
  bounceLight.position.set(3, -2, 1);
  scene.add(bounceLight);
  const mask = document.createElement("canvas");
  mask.width = 256;
  mask.height = 256;
  const context = mask.getContext("2d");
  if (context) {
    context.fillStyle = "#000";
    context.fillRect(0, 0, 256, 256);
    const curve = new Path2D();
    curve.moveTo(0, 138);
    curve.bezierCurveTo(82, 134, 170, 126, 256, 122);
    context.lineCap = "round";
    context.strokeStyle = "rgb(48,48,48)";
    context.lineWidth = 20;
    context.stroke(curve);
    context.strokeStyle = "rgb(132,132,132)";
    context.lineWidth = 11;
    context.stroke(curve);
    context.strokeStyle = "#fff";
    context.lineWidth = 4;
    context.stroke(curve);
  }
  const texture = new CanvasTexture(mask);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    halfWidth = HALF_HEIGHT * (width / height);
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = HALF_HEIGHT;
    camera.bottom = -HALF_HEIGHT;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 700 ? 1.25 : 1.5));
    renderer.setSize(width, height, false);
    scale = getScale();
    if (pivot) {
      pivot.scale.setScalar(scale);
    }
  }

  // The camera looks down the X axis, so horizontal pointer movement follows Z.
  function worldZ(x) {
    return -MathUtils.lerp(-halfWidth, halfWidth, x / width);
  }

  function screenX(z) {
    return ((-z + halfWidth) / (halfWidth * 2)) * width;
  }

  function aimBone(bone, child, weight, target) {
    if (bone && child && weight > 0) {
      bone.updateWorldMatrix(true, true);
      bone.getWorldPosition(origin);
      child.getWorldPosition(end);
      currentAxis.subVectors(end, origin).normalize();
      targetAxis.subVectors(target, origin).normalize();
      if (currentAxis.lengthSq() >= 0.5 && targetAxis.lengthSq() >= 0.5) {
        aimDelta.setFromUnitVectors(currentAxis, targetAxis);
        bone.parent?.getWorldQuaternion(parentWorld);
        inverseParent.copy(parentWorld).invert();
        localDelta.copy(inverseParent).multiply(aimDelta).multiply(parentWorld);
        desiredRotation.copy(localDelta).multiply(bone.quaternion);
        bone.quaternion.slerp(desiredRotation, MathUtils.clamp(weight, 0, 1));
      }
    }
  }

  function aimWrist(bone, wrist, finger, target, weight) {
    if (bone && wrist && weight > 0) {
      bone.updateWorldMatrix(true, true);
      bone.getWorldPosition(origin);
      getPalm(wrist, finger, palm);
      currentAxis.subVectors(palm, origin).normalize();
      targetAxis.subVectors(target, origin).normalize();
      if (currentAxis.lengthSq() >= 0.5 && targetAxis.lengthSq() >= 0.5) {
        aimDelta.setFromUnitVectors(currentAxis, targetAxis);
        bone.parent?.getWorldQuaternion(parentWorld);
        inverseParent.copy(parentWorld).invert();
        localDelta.copy(inverseParent).multiply(aimDelta).multiply(parentWorld);
        desiredRotation.copy(localDelta).multiply(bone.quaternion);
        bone.quaternion.slerp(desiredRotation, MathUtils.clamp(weight, 0, 1));
      }
    }
  }

  function projectBone(bone, x, y) {
    return bone
      ? (bone.getWorldPosition(projection).project(camera),
        {
          x: (projection.x * 0.5 + 0.5) * width,
          y: (-projection.y * 0.5 + 0.5) * height,
        })
      : {
          x,
          y,
        };
  }

  function getPalm(wrist, finger, output) {
    return wrist
      ? (wrist.getWorldPosition(output),
        finger && (finger.getWorldPosition(fingerPosition), output.lerp(fingerPosition, 0.56)),
        output)
      : output.set(0, 0, 0);
  }

  function projectPalm(wrist, finger, x, y) {
    return wrist
      ? (getPalm(wrist, finger, projection).project(camera),
        {
          x: (projection.x * 0.5 + 0.5) * width,
          y: (-projection.y * 0.5 + 0.5) * height,
        })
      : {
          x,
          y,
        };
  }

  // Constrain the three nearest projected joints to the original grab point.
  function startDrag(heldSide) {
    scene.updateMatrixWorld(true);
    const x = screenX(positionZ),
      y = height * 0.72,
      shoulderL = projectBone(leftArm, x - 35, y - 145),
      shoulderR = projectBone(rightArm, x + 35, y - 145),
      elbowL = projectBone(leftElbow, x - 55, y - 100),
      elbowR = projectBone(rightElbow, x + 55, y - 100),
      handL = projectPalm(leftWrist, leftFinger, x - 65, y - 65),
      handR = projectPalm(rightWrist, rightFinger, x + 65, y - 65),
      neckPoint = projectBone(neck, x, y - 165),
      headPoint = projectBone(head, x, y - 205),
      earL = projectBone(leftEar, x - 42, y - 215),
      earR = projectBone(rightEar, x + 42, y - 215),
      pelvisPoint = projectBone(pelvis, x, y - 65),
      hipL = projectBone(leftHip, x - 25, y - 55),
      hipR = projectBone(rightHip, x + 25, y - 55),
      kneeL = projectBone(leftKnee, x - 25, y - 25),
      kneeR = projectBone(rightKnee, x + 25, y - 25),
      footL = projectBone(leftFoot, x - 25, y),
      footR = projectBone(rightFoot, x + 25, y),
      held =
        heldSide === "left"
          ? {
              shoulder: shoulderL,
              elbow: elbowL,
              hand: handL,
            }
          : {
              shoulder: shoulderR,
              elbow: elbowR,
              hand: handR,
            },
      free =
        heldSide === "left"
          ? {
              shoulder: shoulderR,
              elbow: elbowR,
              hand: handR,
            }
          : {
              shoulder: shoulderL,
              elbow: elbowL,
              hand: handL,
            },
      pixelsPerUnit = height / (camera.top - camera.bottom),
      elbow = heldSide === "left" ? leftElbow : rightElbow,
      shoulder = heldSide === "left" ? leftArm : rightArm,
      wrist = heldSide === "left" ? leftWrist : rightWrist,
      finger = heldSide === "left" ? leftFinger : rightFinger,
      shoulderPosition = new Vector3(),
      elbowPosition = new Vector3(),
      handPosition = new Vector3();
    shoulder?.getWorldPosition(shoulderPosition);
    elbow?.getWorldPosition(elbowPosition);
    getPalm(wrist, finger, handPosition);
    const forearmPixels = Math.max(
        5,
        Math.hypot(held.hand.x - held.elbow.x, held.hand.y - held.elbow.y),
      ),
      upperArmPixels = Math.max(
        5,
        Math.hypot(held.elbow.x - held.shoulder.x, held.elbow.y - held.shoulder.y),
      ),
      forearm = Math.max(forearmPixels, elbowPosition.distanceTo(handPosition) * pixelsPerUnit),
      upperArm = Math.max(
        upperArmPixels,
        shoulderPosition.distanceTo(elbowPosition) * pixelsPerUnit,
      ),
      pixelsPerZ = width / Math.max(halfWidth * 2, 0.001),
      vx = -speedZ * pixelsPerZ,
      vy = -speedY * pixelsPerUnit,
      step = 1 / 60,
      point = (pos, inverseMass, pinned = false) => ({
        x: pos.x,
        y: pos.y,
        previousX: pinned ? pos.x : pos.x - vx * step,
        previousY: pinned ? pos.y : pos.y - vy * step,
        inverseMass: pinned ? 0 : inverseMass,
        pinned,
      }),
      points = {
        grabHand: point(held.hand, 1),
        grabElbow: point(held.elbow, 0.85),
        grabShoulder: point(held.shoulder, 0.55),
        freeShoulder: point(free.shoulder, 0.55),
        freeElbow: point(free.elbow, 0.9),
        freeHand: point(free.hand, 1),
        neck: point(neckPoint, 0.42),
        head: point(headPoint, 0.58),
        leftEar: point(earL, 0.72),
        rightEar: point(earR, 0.72),
        pelvis: point(pelvisPoint, 0.38),
        leftHip: point(hipL, 0.58),
        rightHip: point(hipR, 0.58),
        leftKnee: point(kneeL, 0.9),
        rightKnee: point(kneeR, 0.9),
        leftFoot: point(footL, 1),
        rightFoot: point(footR, 1),
        grabAnchor: point(
          {
            x: pointerX,
            y: pointerY,
          },
          0,
          true,
        ),
      },
      constraints = [],
      connect = (from, to, stiffness = 1, length) => {
        const a = points[from],
          b = points[to];
        constraints.push({
          a: from,
          b: to,
          length: length ?? Math.max(5, Math.hypot(b.x - a.x, b.y - a.y)),
          stiffness,
        });
      };
    connect("grabHand", "grabElbow", 1, forearm);
    connect("grabElbow", "grabShoulder", 1, upperArm);
    connect("grabShoulder", "neck", 0.98);
    connect("freeShoulder", "neck", 0.98);
    connect("freeShoulder", "freeElbow");
    connect("freeElbow", "freeHand");
    connect("grabShoulder", "freeShoulder", 0.98);
    connect("neck", "pelvis", 0.98);
    connect("head", "neck", 0.95);
    connect("leftEar", "head", 0.98);
    connect("leftEar", "neck", 0.94);
    connect("rightEar", "head", 0.98);
    connect("rightEar", "neck", 0.94);
    connect("grabShoulder", "pelvis", 0.94);
    connect("freeShoulder", "pelvis", 0.94);
    connect("pelvis", "leftHip", 0.96);
    connect("pelvis", "rightHip", 0.96);
    connect("leftHip", "rightHip", 0.96);
    connect("leftHip", "leftKnee");
    connect("leftKnee", "leftFoot");
    connect("rightHip", "rightKnee");
    connect("rightKnee", "rightFoot");
    const nearest = Object.entries(points)
      .filter(([joint]) => joint !== "grabAnchor")
      .map(([joint, position]) => ({
        name: joint,
        distance: Math.hypot(position.x - pointerX, position.y - pointerY),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    for (const joint of nearest) connect("grabAnchor", joint.name, 1);
    return {
      points,
      constraints,
      torsoRestAngle: Math.atan2(neckPoint.x - pelvisPoint.x, pelvisPoint.y - neckPoint.y),
      pinnedPointName: "grabAnchor",
    };
  }

  // Verlet integration in screen pixels. Convert pelvis velocity back to world units on release.
  function solveDrag(rigidBody, delta) {
    const dt = Math.max(delta, 0.001),
      anchor = rigidBody.points[rigidBody.pinnedPointName];
    anchor.previousX = anchor.x;
    anchor.previousY = anchor.y;
    anchor.x = pointerX;
    anchor.y = pointerY;
    for (const particle of Object.values(rigidBody.points)) {
      if (particle.pinned) continue;
      const vx = (particle.x - particle.previousX) * DRAG_FRICTION,
        vy = (particle.y - particle.previousY) * DRAG_FRICTION;
      particle.previousX = particle.x;
      particle.previousY = particle.y;
      particle.x += vx;
      particle.y += vy + DRAG_GRAVITY * dt * dt;
    }
    for (let pass = 0; pass < SOLVER_STEPS; pass += 1)
      for (const constraint of rigidBody.constraints) {
        const from = rigidBody.points[constraint.a],
          to = rigidBody.points[constraint.b],
          dx = to.x - from.x,
          dy = to.y - from.y,
          distance = Math.max(Math.hypot(dx, dy), 0.001),
          mass = from.inverseMass + to.inverseMass;
        if (mass <= 0) continue;
        const correction = ((distance - constraint.length) / distance) * constraint.stiffness,
          shiftX = dx * correction,
          shiftY = dy * correction;
        if (!from.pinned) {
          const fraction = from.inverseMass / mass;
          from.x += shiftX * fraction;
          from.y += shiftY * fraction;
        }
        if (!to.pinned) {
          const fraction = to.inverseMass / mass;
          to.x -= shiftX * fraction;
          to.y -= shiftY * fraction;
        }
      }
    const neckPoint = rigidBody.points.neck,
      pelvisPoint = rigidBody.points.pelvis;
    bodyAngle = -(
      Math.atan2(neckPoint.x - pelvisPoint.x, pelvisPoint.y - neckPoint.y) -
      rigidBody.torsoRestAngle
    );
    const vx = (pelvisPoint.x - pelvisPoint.previousX) / dt,
      vy = (pelvisPoint.y - pelvisPoint.previousY) / dt;
    throwZ = (-vx / Math.max(width, 1)) * (halfWidth * 2);
    throwY = (-vy / Math.max(height, 1)) * (camera.top - camera.bottom);
  }

  function unproject(point, bone) {
    return (
      bone ? bone.getWorldPosition(projection) : projection.set(0, 0, 0),
      targetPoint.set(
        projection.x,
        MathUtils.lerp(camera.top, camera.bottom, point.y / Math.max(height, 1)),
        worldZ(point.x),
      )
    );
  }

  function move(event) {
    if (pointerId !== null && event.pointerId !== pointerId) return;
    tracking = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    const z = worldZ(pointerX),
      margin = scale * 0.28;
    targetZ = MathUtils.clamp(z, -halfWidth + margin, halfWidth - margin);
  }

  function release(keepTracking) {
    if (state !== "hanging") {
      pointerId = null;
      return;
    }
    state = "airborne";
    side = null;
    speedZ = MathUtils.clamp(throwZ, -1.5, 1.5);
    speedY = MathUtils.clamp(throwY, -1.4, 1);
    drag = null;
    pointerId = null;
    tracking = keepTracking;
    targetZ = positionZ;
  }

  function leave() {
    tracking = false;
    targetZ = positionZ;
    release(false);
  }

  function hitTest(x, y) {
    if (!body) return false;
    scene.updateMatrixWorld(true);
    bounds.setFromObject(body);
    if (bounds.isEmpty()) return false;
    let left = Number.POSITIVE_INFINITY,
      right = Number.NEGATIVE_INFINITY,
      top = Number.POSITIVE_INFINITY,
      bottom = Number.NEGATIVE_INFINITY;
    for (const cornerX of [bounds.min.x, bounds.max.x])
      for (const cornerY of [bounds.min.y, bounds.max.y])
        for (const cornerZ of [bounds.min.z, bounds.max.z]) {
          targetPoint.set(cornerX, cornerY, cornerZ).project(camera);
          const px = (targetPoint.x * 0.5 + 0.5) * width,
            py = (-targetPoint.y * 0.5 + 0.5) * height;
          left = Math.min(left, px);
          right = Math.max(right, px);
          top = Math.min(top, py);
          bottom = Math.max(bottom, py);
        }
    const padding = 8;
    return (
      x >= left - padding && x <= right + padding && y >= top - padding && y <= bottom + padding
    );
  }

  function press(event) {
    if (
      event.defaultPrevented ||
      event.target?.closest?.("a,button,input,select,textarea,[contenteditable]")
    )
      return;
    if (event.button === 0 && pointerId === null && hitTest(event.clientX, event.clientY)) {
      event.preventDefault();
      tracking = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      pointerId = event.pointerId;
      side = event.clientX < screenX(positionZ) ? "left" : "right";
      drag = startDrag(side);
      state = "hanging";
      throwY = throwZ = 0;
      bodyAngle = 0;
      speedY = 0;
      speedZ = 0;
      targetZ = positionZ;
    }
  }

  function lift(event) {
    if (pointerId !== null && event.pointerId === pointerId) {
      release(true);
    }
  }

  function cancel(event) {
    if (pointerId !== null && event.pointerId === pointerId) {
      release(false);
    }
  }

  function onResize() {
    resize();
    targetZ = worldZ(pointerX);
    const margin = scale * 0.28;
    targetZ = MathUtils.clamp(targetZ, -halfWidth + margin, halfWidth - margin);
    positionZ = MathUtils.clamp(positionZ, -halfWidth + margin, halfWidth - margin);
  }

  function onVisibility() {
    visible = !document.hidden;
    lastTime = performance.now();
  }

  function onContextLost(event) {
    event.preventDefault();
    dispose();
  }
  window.addEventListener("pointermove", move, {
    passive: true,
  });
  window.addEventListener("pointerdown", press);
  window.addEventListener("pointerup", lift);
  window.addEventListener("pointercancel", cancel);
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
  window.addEventListener("resize", onResize, {
    passive: true,
  });
  document.addEventListener("visibilitychange", onVisibility);
  renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
  resize();
  const loader = new GLTFLoader();
  loader.load(
    model,
    (gltf) => {
      if (disposed) {
        disposeScene(gltf.scene);
        return;
      }
      rig = gltf.scene;
      rig.traverse((node) => {
        if (node instanceof SkinnedMesh) {
          node.frustumCulled = false;
          node.skeleton.pose();
        }
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          if (
            material instanceof MeshStandardMaterial &&
            material.name === "Hammond Whiskers Web"
          ) {
            material.color.setHex(2368548);
            material.alphaMap = texture;
            material.transparent = true;
            material.alphaTest = 0.035;
            material.opacity = 0.5;
            material.depthWrite = false;
            material.needsUpdate = true;
          }
        }
      });
      const box = new Box3().setFromObject(rig);
      if (box.isEmpty()) {
        dispose();
        return;
      }
      const size = box.getSize(new Vector3()),
        center = box.getCenter(new Vector3()),
        unitScale = 1 / Math.max(size.y, 0.001);
      rig.scale.setScalar(unitScale);
      rig.position.set(-center.x * unitScale, -box.min.y * unitScale, -center.z * unitScale);
      body = new Group();
      pivot = new Group();
      pivot.scale.setScalar(scale);
      pivot.add(rig);
      body.add(pivot);
      body.position.set(0, GROUND, positionZ);
      scene.add(body);
      head = rig.getObjectByName("Head");
      neck = rig.getObjectByName("Neck");
      spine = rig.getObjectByName("Spine_3");
      leftEar = rig.getObjectByName("bone_039C");
      rightEar = rig.getObjectByName("bone_039D");
      leftEye = rig.getObjectByName("Eyeball_L");
      rightEye = rig.getObjectByName("Eyeball_R");
      pelvis = rig.getObjectByName("Pelvis");
      leftHip = rig.getObjectByName("Thigh_L");
      rightHip = rig.getObjectByName("Thigh_R");
      leftKnee = rig.getObjectByName("Knee_L");
      rightKnee = rig.getObjectByName("Knee_R");
      leftFoot = rig.getObjectByName("Foot_L");
      rightFoot = rig.getObjectByName("Foot_R");
      leftToe = rig.getObjectByName("Toe_L");
      rightToe = rig.getObjectByName("Toe_R");
      leftArm = rig.getObjectByName("Arm_L");
      rightArm = rig.getObjectByName("Arm_R");
      leftElbow = rig.getObjectByName("Elbow_L");
      rightElbow = rig.getObjectByName("Elbow_R");
      leftClavicle = rig.getObjectByName("Clavicle_L");
      rightClavicle = rig.getObjectByName("Clavicle_R");
      leftWrist = rig.getObjectByName("Wrist_L");
      rightWrist = rig.getObjectByName("Wrist_R");
      leftFinger = rig.getObjectByName("MiddleFinger_1_L");
      rightFinger = rig.getObjectByName("MiddleFinger_1_R");
      rig.getWorldQuaternion(modelRotation);
      modelX.copy(axisX).applyQuaternion(modelRotation).normalize();
      modelY.copy(axisY).applyQuaternion(modelRotation).normalize();
      for (const bone of [leftFoot, rightFoot]) {
        if (bone?.parent) {
          bone.parent.getWorldQuaternion(parentRotation);
          tiltAxis.copy(modelX).applyQuaternion(parentRotation.invert()).normalize();
          footTilt.setFromAxisAngle(tiltAxis, -0.98);
          footRest.set(bone, footTilt.clone().multiply(bone.quaternion));
          bone.parent.getWorldQuaternion(parentRotation);
          upAxis.copy(modelY).applyQuaternion(parentRotation.invert()).normalize();
          footUp.set(bone, upAxis.clone());
        }
      }
      for (const bone of [leftToe, rightToe]) {
        if (bone?.parent) {
          bone.parent.getWorldQuaternion(parentRotation);
          tiltAxis.copy(modelX).applyQuaternion(parentRotation.invert()).normalize();
          footTilt.setFromAxisAngle(tiltAxis, 0.5);
          toeRest.set(bone, footTilt.clone().multiply(bone.quaternion));
        }
      }
      for (const bone of [
        leftClavicle,
        rightClavicle,
        leftArm,
        rightArm,
        leftElbow,
        rightElbow,
        leftWrist,
        rightWrist,
      ]) {
        if (bone) {
          armRest.set(bone, bone.quaternion.clone());
        }
      }
      if (leftArm) {
        armTilt.setFromAxisAngle(axisZ, -0.82);
        armRest.get(leftArm)?.multiply(armTilt);
      }
      if (rightArm) {
        armTilt.setFromAxisAngle(axisZ, -0.82);
        armRest.get(rightArm)?.multiply(armTilt);
      }
      if (gltf.animations.length > 0) {
        const clip =
            gltf.animations.find((item) => item.name === "Animation") ?? gltf.animations[0],
          mixer = new AnimationMixer(rig),
          action = mixer.clipAction(clip);
        action.setLoop(LoopRepeat, Infinity);
        action.play();
        const bones = [];
        rig.traverse((bone) => {
          if (bone instanceof Bone && clip.tracks.some((track) => track.name.includes(bone.name))) {
            bones.push(bone);
          }
        });
        mixer.setTime(0);
        const initial = new Map();
        for (const bone of bones)
          initial.set(bone, {
            position: bone.position.clone(),
            quaternion: bone.quaternion.clone(),
          });
        mixer.setTime(clip.duration * 0.5);
        const rest = new Map();
        for (const bone of bones) {
          const start = initial.get(bone);
          if (!start) continue;
          const position = bone.position.clone(),
            rotation = bone.quaternion.clone();
          bone.position.copy(start.position).lerp(position, 0.5);
          bone.quaternion.copy(start.quaternion).slerp(rotation, 0.5).normalize();
          rest.set(bone, {
            position: bone.position.clone(),
            quaternion: bone.quaternion.clone(),
          });
        }
        mixer.stopAllAction();
        for (const [bone, restPose] of rest) {
          bone.position.copy(restPose.position);
          bone.quaternion.copy(restPose.quaternion);
        }
      }
      rig.traverse((node) => {
        if (node instanceof Bone) {
          restRotations.set(node, node.quaternion.clone());
          restPositions.set(node, node.position.clone());
          restScales.set(node, node.scale.clone());
        }
      });
      for (const [bone, rotation] of armRest) {
        bone.quaternion.copy(rotation);
        restRotations.set(bone, rotation.clone());
      }
      const runClip = gltf.animations.find((clip) => clip.name === "Hammond_Mixamo_Run");
      if (runClip) {
        runMixer = new AnimationMixer(rig);
        runAction = runMixer.clipAction(runClip);
        runAction.setLoop(LoopRepeat, Infinity);
        runAction.enabled = true;
        runAction.play();
        runAction.setEffectiveWeight(0);
      }
      faceMixer = new AnimationMixer(rig);
      loadFace(expression, "Hammond_Face_005576", expressionTracks, false);
      loadFace(idle, "Hammond_Face_Idle_005745", idleTracks, true);
      stage.dataset.ready = "true";
      lastTime = performance.now();
    },
    undefined,
    dispose,
  );

  function loadFace(url, name, pattern, loop) {
    loader.load(
      url,
      (face) => {
        const clip = face.animations[0];
        disposeScene(face.scene);
        if (disposed || !clip) return;

        const tracks = clip.tracks.filter((track) => pattern.test(track.name));
        const action = faceMixer.clipAction(new AnimationClip(name, clip.duration, tracks));
        if (loop) {
          idleAction = action;
          action.setLoop(LoopRepeat, Infinity).play();
        } else {
          // As on the source site, register the one-shot without looping it over idle.
          action.setLoop(LoopOnce, 1);
          action.clampWhenFinished = false;
        }
      },
      undefined,
      () => {
        // Facial animation is optional. Keep cursor tracking and grabbing active.
      },
    );
  }

  // Blend the supplied run and idle clips with tracking, suspension and landing.
  function tick(now) {
    frame = window.requestAnimationFrame(tick);
    if (!visible || !body || !pivot || !rig) {
      lastTime = now;
      return;
    }
    const delta = Math.min((now - lastTime) / 1000, 1 / 30);
    lastTime = now;
    elapsed += delta;
    landingTime = Math.max(0, landingTime - delta);
    if (state === "hanging") {
      speedY = 0;
      if (drag) {
        solveDrag(drag, delta);
      }
    } else if (landingTime > 0) {
      speedY = 0;
      positionY = GROUND;
    } else {
      speedY = Math.max(speedY + GRAVITY * delta, -3.2);
      positionY += speedY * delta;
    }
    const distance = targetZ - positionZ,
      gap = Math.abs(distance),
      overshoot = gap <= FOLLOW_DISTANCE ? 0 : distance - Math.sign(distance) * FOLLOW_DISTANCE,
      acceleration =
        state === "hanging"
          ? 0
          : state === "airborne"
            ? overshoot * 3.2 - speedZ * 1.15
            : overshoot * STIFFNESS - speedZ * DAMPING;
    if (state === "hanging") {
      speedZ = throwZ;
    } else {
      speedZ += acceleration * delta;
      speedZ = MathUtils.clamp(speedZ, -MAX_SPEED, MAX_SPEED);
      if (gap <= FOLLOW_DISTANCE && Math.abs(speedZ) < 0.03) {
        speedZ *= Math.exp(-12 * delta);
      }
      positionZ += speedZ * delta;
    }
    const velocity = -speedZ,
      distanceFactor = MathUtils.smoothstep(gap, FOLLOW_DISTANCE * 1.05, FOLLOW_DISTANCE + 0.68),
      motionFactor = MathUtils.smoothstep(Math.abs(velocity), 0.012, 0.3),
      desiredTurn =
        state === "hanging"
          ? 0
          : Math.abs(velocity) > 0.018
            ? Math.sign(velocity) * distanceFactor * motionFactor
            : 0;
    turn = MathUtils.damp(turn, desiredTurn, 9.5, delta);
    const yaw = Math.PI * 0.5 + turn * Math.PI * 0.5;
    facing.setFromAxisAngle(axisY, yaw);
    if (state === "hanging") {
      pivot.quaternion.copy(facing);
    } else {
      pivot.quaternion.slerp(facing, 1 - Math.exp(-10.5 * delta));
    }
    body.rotation.x =
      state === "hanging" ? bodyAngle : MathUtils.damp(body.rotation.x, 0, 7.5, delta);
    body.position.z = positionZ;
    const speed = MathUtils.clamp(Math.abs(speedZ) / MAX_SPEED, 0, 1),
      blend = state === "hanging" ? 0 : MathUtils.smoothstep(speed, 0.04, 0.42);
    runWeight = MathUtils.damp(runWeight, blend, 8, delta);
    if (speed < 0.012 && gap <= FOLLOW_DISTANCE * 1.1 && runWeight < 0.018) {
      runWeight = 0;
    }
    const resetBone = (bone) => {
      if (!bone) return;
      const rotation = restRotations.get(bone),
        position = restPositions.get(bone),
        scaleAtRest = restScales.get(bone);
      if (rotation) {
        bone.quaternion.copy(rotation);
      }
      if (position) {
        bone.position.copy(position);
      }
      if (scaleAtRest) {
        bone.scale.copy(scaleAtRest);
      }
    };
    resetBone(spine);
    resetBone(neck);
    resetBone(head);
    resetBone(leftEar);
    resetBone(rightEar);
    resetBone(leftEye);
    resetBone(rightEye);
    resetBone(leftClavicle);
    resetBone(rightClavicle);
    resetBone(leftArm);
    resetBone(rightArm);
    resetBone(leftElbow);
    resetBone(rightElbow);
    resetBone(leftWrist);
    resetBone(rightWrist);
    resetBone(leftFoot);
    resetBone(rightFoot);
    resetBone(leftToe);
    resetBone(rightToe);
    const inAir = state === "grounded" ? 0 : 1;
    airWeight = MathUtils.damp(airWeight, inAir, state === "grounded" ? 11 : 20, delta);
    if (runAction) {
      runAction.setEffectiveWeight(runWeight * (1 - airWeight * 0.44));
      runAction.setEffectiveTimeScale(runWeight > 0 ? 0.72 + speed * 1.18 : 0);
    }
    runMixer?.update(delta);
    if (idleAction) {
      idleAction.setEffectiveWeight(MathUtils.damp(idleAction.getEffectiveWeight(), 1, 12, delta));
    }
    faceMixer?.update(delta);
    const blendArm = (bone, weight) => {
      if (!bone) return;
      const rotation = restRotations.get(bone);
      if (rotation) {
        pose.copy(bone.quaternion);
        bone.quaternion.copy(rotation).slerp(pose, weight);
      }
    };
    blendArm(leftClavicle, 0.18);
    blendArm(rightClavicle, 0.18);
    blendArm(leftArm, 0.44);
    blendArm(rightArm, 0.44);
    blendArm(leftElbow, 0.54);
    blendArm(rightElbow, 0.54);
    blendArm(leftWrist, 0.4);
    blendArm(rightWrist, 0.4);
    scene.updateMatrixWorld(true);
    if (leftToe && rightToe && state !== "hanging") {
      leftToe.getWorldPosition(toeL);
      rightToe.getWorldPosition(toeR);
      let lowest = Math.min(toeL.y, toeR.y);
      const plantFoot = (foot, toe, toeHeight, weight) => {
        if (!foot) return 0;
        const rest = footRest.get(foot);
        if (!rest) return 0;
        const planted = 1 - MathUtils.smoothstep(toeHeight - lowest, 0.006, 0.036),
          still = 1 - MathUtils.smoothstep(runWeight, 0.025, 0.38),
          target = MathUtils.lerp(planted, 1, still) * (1 - airWeight),
          amount = MathUtils.damp(weight, target, 14, delta),
          strength = MathUtils.lerp(0.64, 1, still),
          stride = runWeight * 0.08,
          blend = MathUtils.lerp(stride, strength, amount);
        foot.quaternion.slerp(rest, blend);
        const restToe = toe ? toeRest.get(toe) : null;
        if (toe && restToe) {
          const toeContact = MathUtils.lerp(0.72, 1, contact);
          toe.quaternion.slerp(
            restToe,
            MathUtils.lerp(runWeight * 0.05, strength * toeContact, amount),
          );
        }
        const squash = amount * contact,
          baseScale = restScales.get(foot);
        if (baseScale) {
          foot.scale.copy(baseScale);
          foot.scale.x *= MathUtils.lerp(1, 0.63, squash);
          foot.scale.y *= MathUtils.lerp(1, 1.09, squash);
        }
        const toeScale = toe ? restScales.get(toe) : null;
        if (toe && toeScale) {
          toe.scale.copy(toeScale);
          toe.scale.x *= MathUtils.lerp(1, 0.72, squash);
          toe.scale.y *= MathUtils.lerp(1, 1.07, squash);
        }
        return amount;
      };
      leftPlant = plantFoot(leftFoot, leftToe, toeL.y, leftPlant);
      rightPlant = plantFoot(rightFoot, rightToe, toeR.y, rightPlant);
      scene.updateMatrixWorld(true);
      leftToe.getWorldPosition(toeL);
      rightToe.getWorldPosition(toeR);
      lowest = Math.min(toeL.y, toeR.y);
      const levelFoot = (foot, toeHeight, plant) => {
        if (!foot) return;
        const up = footUp.get(foot);
        if (!up) return;
        const lift = Math.max(0, toeHeight - lowest),
          rest = 1 - MathUtils.smoothstep(runWeight, 0.08, 0.42),
          pressure = plant * runWeight * 0.32,
          strength = Math.max(rest, pressure),
          offset = (Math.min(lift, 0.022) * strength) / Math.max(scale, 0.001);
        foot.position.addScaledVector(up, -offset);
      };
      levelFoot(leftFoot, toeL.y, leftPlant);
      levelFoot(rightFoot, toeR.y, rightPlant);
    }
    pivot.scale.setScalar(scale);
    body.position.y = positionY;
    scene.updateMatrixWorld(true);
    bounds.setFromObject(pivot, true);
    const penetration = camera.bottom + FLOOR_OFFSET - bounds.min.y,
      landed = state === "airborne" && speedY <= 0 && positionY <= GROUND,
      grounded = state === "grounded" && landingTime <= 0,
      onFloor = landingTime > 0 || landed || (grounded && penetration >= 0);
    if (grounded && penetration >= 0) {
      positionY += Math.min(penetration, 0.12);
      if (speedY < 0) {
        speedY = 0;
      }
    }
    if (landed) {
      positionY = GROUND;
      speedY = 0;
      state = "grounded";
      landingTime = LANDING_TIME;
    }
    contact = MathUtils.damp(
      contact,
      onFloor && state !== "airborne" ? 1 : 0,
      onFloor ? 24 : 8,
      delta,
    );
    body.position.y = positionY;
    scene.updateMatrixWorld(true);
    let faceX = screenX(positionZ),
      faceY = height * 0.72;
    if (head) {
      head.getWorldPosition(headPosition).project(camera);
      faceX = (headPosition.x * 0.5 + 0.5) * width;
      faceY = (-headPosition.y * 0.5 + 0.5) * height;
    }
    const dx = (pointerX - faceX) / Math.max(width, 1),
      dy = (faceY - pointerY) / Math.max(height, 1),
      forward = 1 - Math.abs(turn),
      pitch = tracking ? MathUtils.clamp(dy * 2.75, -0.62, 1.02) : 0,
      heading = tracking ? MathUtils.clamp(Math.atan2(dx, 0.085), -0.86, 0.86) * forward : 0;
    lookPitch = MathUtils.damp(lookPitch, pitch, 6.8, delta);
    lookYaw = MathUtils.damp(lookYaw, heading, 7.4, delta);
    if (neck && state !== "hanging") {
      neckTilt.setFromAxisAngle(axisX, -lookPitch * 0.42);
      neckTurn.setFromAxisAngle(axisY, lookYaw * 0.38);
      neck.quaternion.multiply(neckTurn).multiply(neckTilt);
    }
    if (head && state !== "hanging") {
      headTilt.setFromAxisAngle(axisX, -lookPitch * 0.82);
      headTurn.setFromAxisAngle(axisY, lookYaw * 0.74);
      head.quaternion.multiply(headTurn).multiply(headTilt);
    }
    eyeTilt.setFromAxisAngle(axisX, -lookPitch * 0.28);
    eyeTurn.setFromAxisAngle(axisY, lookYaw * 0.52);
    if (leftEye) {
      leftEye.quaternion.multiply(eyeTurn).multiply(eyeTilt);
    }
    if (rightEye) {
      rightEye.quaternion.multiply(eyeTurn).multiply(eyeTilt);
    }
    const speedChange = (speedZ - previousSpeed) / Math.max(delta, 0.001);
    previousSpeed = speedZ;
    const angle = MathUtils.clamp(-velocity * 0.16 - speedChange * 0.012, -0.16, 0.18);
    if (spine && state !== "hanging") {
      const breath = (1 - runWeight) * Math.sin(elapsed * 2.3) * 0.025;
      lean.setFromAxisAngle(axisX, angle + breath);
      spine.quaternion.multiply(lean);
    }
    if ((side === "left" ? leftWrist : rightWrist) && state === "hanging" && drag) {
      scene.updateMatrixWorld(true);
      const points = drag.points,
        pelvisTarget = unproject(points.pelvis, pelvis);
      if (pelvis) {
        pelvis.getWorldPosition(projection);
        positionY += pelvisTarget.y - projection.y;
        positionZ += pelvisTarget.z - projection.z;
        body.position.y = positionY;
        body.position.z = positionZ;
        scene.updateMatrixWorld(true);
      }
      aimBone(spine, neck, 1, unproject(points.neck, neck));
      aimBone(neck, head, 1, unproject(points.head, head));
      if (side === "left") {
        aimBone(leftClavicle, leftArm, 1, unproject(points.grabShoulder, leftArm));
        aimBone(leftArm, leftElbow, 1, unproject(points.grabElbow, leftElbow));
        aimWrist(leftElbow, leftWrist, leftFinger, unproject(points.grabHand, leftWrist), 1);
        aimBone(rightClavicle, rightArm, 1, unproject(points.freeShoulder, rightArm));
        aimBone(rightArm, rightElbow, 1, unproject(points.freeElbow, rightElbow));
        aimBone(rightElbow, rightWrist, 1, unproject(points.freeHand, rightWrist));
      } else {
        aimBone(rightClavicle, rightArm, 1, unproject(points.grabShoulder, rightArm));
        aimBone(rightArm, rightElbow, 1, unproject(points.grabElbow, rightElbow));
        aimWrist(rightElbow, rightWrist, rightFinger, unproject(points.grabHand, rightWrist), 1);
        aimBone(leftClavicle, leftArm, 1, unproject(points.freeShoulder, leftArm));
        aimBone(leftArm, leftElbow, 1, unproject(points.freeElbow, leftElbow));
        aimBone(leftElbow, leftWrist, 1, unproject(points.freeHand, leftWrist));
      }
      aimBone(leftHip, leftKnee, 1, unproject(points.leftKnee, leftKnee));
      aimBone(leftKnee, leftFoot, 1, unproject(points.leftFoot, leftFoot));
      aimBone(rightHip, rightKnee, 1, unproject(points.rightKnee, rightKnee));
      aimBone(rightKnee, rightFoot, 1, unproject(points.rightFoot, rightFoot));
    }
    const sway =
      state === "hanging"
        ? 0
        : Math.sin(elapsed * (5.5 + speed * 8)) * (0.025 + speed * 0.055) - speedChange * 0.004;
    if (leftEar) {
      earTiltL.setFromAxisAngle(axisZ, sway);
      leftEar.quaternion.multiply(earTiltL);
    }
    if (rightEar) {
      earTiltR.setFromAxisAngle(axisZ, -sway * 0.86);
      rightEar.quaternion.multiply(earTiltR);
    }
    if (stage.dataset.state !== state) stage.dataset.state = state;
    renderer.render(scene, camera);
  }
  frame = window.requestAnimationFrame(tick);
  return dispose;

  function dispose() {
    if (disposed) return;
    delete stage.dataset.ready;
    delete stage.dataset.state;
    stage.remove();
    disposed = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", press);
    window.removeEventListener("pointerup", lift);
    window.removeEventListener("pointercancel", cancel);
    document.documentElement.removeEventListener("pointerleave", leave);
    window.removeEventListener("blur", leave);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    runMixer?.stopAllAction();
    faceMixer?.stopAllAction();
    if (rig) {
      disposeScene(rig);
    }
    texture.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
}
