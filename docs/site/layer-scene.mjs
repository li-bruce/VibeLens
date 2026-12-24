/** A small real WebGL scene: shared graph objects and on-demand frames.
 * Only the visible introduction loads Three.js. Offscreen and hidden scenes stop
 * rendering; selection changes emphasis without rebuilding GPU geometry.
 */
import * as T from "./viewer/spatial-three.vendor.js";
import { nodeGeometry } from "./viewer/spatial-geometry.js";

export function layerScene(host, items, onSelect) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0xf5f7fa, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.prepend(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 12000);
  const home = new T.Vector3(570, 452, 1850);
  camera.position.copy(home);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.enableDamping = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.enablePan = false;
  // Keep the introduction's natural page scroll; orbiting uses a drag.
  controls.enableZoom = false;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI * 0.47;
  // Preserve page scrolling on touch. A horizontal drag still orbits the model.
  renderer.domElement.style.touchAction = "pan-y";
  scene.add(new T.AmbientLight(0xffffff, 2));
  const light = new T.DirectionalLight(0xffffff, 2.2);
  light.position.set(3, 7, 5);
  scene.add(light);
  const planes = [],
    objects = [],
    captions = [];
  const anchors = [];
  const wireMaterial = new T.LineBasicMaterial({
    color: 0x73889a,
    transparent: true,
    opacity: 0.66,
  });
  for (const [index, item] of items.entries()) {
    const group = new T.Group();
    const middle = (items.length - 1) / 2;
    group.position.y = (middle - index) * 92;
    const surface = new T.Mesh(
      new T.BoxGeometry(640, 4, 242),
      new T.MeshPhysicalMaterial({
        color: item.color,
        transparent: true,
        opacity: 0.1,
        roughness: 0.4,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    surface.userData.index = index;
    group.add(surface);
    const outline = new T.LineSegments(
      new T.EdgesGeometry(surface.geometry),
      new T.LineBasicMaterial({
        color: item.color,
        transparent: true,
        opacity: 0.4,
      }),
    );
    group.add(outline);
    const geometry = nodeGeometry(item.type);
    const nodes = [-201, 0, 201].map((x, j) => {
      const object = new T.Mesh(
        geometry,
        new T.MeshStandardMaterial({ color: item.color, roughness: 0.38 }),
      );
      object.position.set(x, 8, j === 1 ? -30 : 25);
      object.scale.setScalar(j === 1 ? 25 : 21);
      object.userData.index = index;
      group.add(object);
      objects.push(object);
      return object;
    });
    const points = nodes.map((node) => node.position.clone());
    group.add(new T.Line(new T.BufferGeometry().setFromPoints(points), wireMaterial));
    scene.add(group);
    planes.push({ surface, outline, nodes });
    anchors.push(nodes[1].position.clone().add(group.position));
    nodes.forEach((node, column) => {
      const caption = document.createElement("span");
      caption.className = "layer-node-caption";
      host.append(caption);
      caption.setAttribute("aria-hidden", "true");
      captions.push({
        element: caption,
        point: node.position.clone().add(group.position),
        index,
        column,
      });
    });
  }
  const spine = new T.Line(new T.BufferGeometry().setFromPoints(anchors), wireMaterial);
  scene.add(spine);
  let frame = 0,
    visible = true,
    selected = [];
  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw() {
    frame = 0;
    const moving = controls.update();
    renderer.render(scene, camera);
    const width = host.clientWidth,
      height = host.clientHeight;
    // Read caption widths only after a selection or a resize. Dragging the
    // camera just projects the three active anchors and updates transforms.
    const projected = selected.map(({ point, width: labelWidth, element }) => {
      const pointOnScreen = point.clone().project(camera);
      const x = ((pointOnScreen.x + 1) * width) / 2;
      const y = ((1 - pointOnScreen.y) * height) / 2;
      return { element, x, y, left: x - labelWidth / 2, right: x + labelWidth / 2 };
    });
    projected.sort((a, b) => a.left - b.left);
    // At a side angle the labels can converge. The text column stays visible.
    const hide = projected.some(
      ({ left, right }, i) => left < 0 || right > width || (i && projected[i - 1].right + 5 > left),
    );
    for (const { element, x, y } of projected) {
      element.style.transform = `translate(${x}px,${y}px)`;
      element.style.visibility = hide ? "hidden" : "visible";
    }
    if (moving) schedule();
  }
  function select(index, language = 0) {
    selected = captions.filter((caption) => caption.index === index);
    planes.forEach(({ surface, outline, nodes }, i) => {
      surface.material.opacity = i === index ? 0.32 : 0.055;
      outline.material.opacity = i === index ? 0.95 : 0.23;
      nodes.forEach((node) => {
        node.material.emissive.setHex(i === index ? items[i].color : 0);
        node.material.emissiveIntensity = i === index ? 0.12 : 0;
      });
    });
    captions.forEach((caption) => {
      caption.element.textContent = items[caption.index].examples[language][caption.column];
      caption.element.style.display = caption.index === index ? "block" : "none";
    });
    measureCaptions();
    schedule();
  }
  function measureCaptions() {
    for (const caption of selected) caption.width = caption.element.offsetWidth;
  }
  const resize = new ResizeObserver(() => {
    const width = host.clientWidth,
      height = host.clientHeight;
    measureCaptions();
    renderer.setSize(width, height, false);
    // Match the film's elevation and reserve room for the labels at either end.
    // The orthographic camera keeps top and bottom layers the same width.
    const unit = Math.max(800 / Math.max(1, height), 800 / Math.max(1, width));
    camera.right = (width * unit) / 2;
    camera.left = -camera.right;
    camera.top = (height * unit) / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    schedule();
  });
  resize.observe(host);
  controls.addEventListener("change", schedule);
  let pressed = null;
  renderer.domElement.addEventListener(
    "pointerdown",
    (event) => (pressed = [event.clientX, event.clientY]),
  );
  renderer.domElement.addEventListener("pointerup", (event) => {
    if (!pressed || Math.hypot(event.clientX - pressed[0], event.clientY - pressed[1]) > 6) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        (-(event.clientY - bounds.top) / bounds.height) * 2 + 1,
      ),
      camera,
    );
    const hit = ray.intersectObjects([...objects, ...planes.map((plane) => plane.surface)])[0];
    if (hit) onSelect(hit.object.userData.index);
  });
  document.addEventListener("visibilitychange", schedule);
  select(0);
  return {
    select,
    visible(value) {
      visible = value;
      if (!value && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    },
    reset() {
      camera.position.copy(home);
      controls.target.set(0, 0, 0);
      controls.update();
      schedule();
    },
  };
}
