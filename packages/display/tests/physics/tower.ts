// The real tower model for physics tests: three's own loaders need a browser, so this reads the .glb by hand.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import * as THREE from 'three';

const PKG = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(PKG, 'package.json'));

/** Every mesh of a Draco-compressed `.glb` in the assets package, named and placed as the app has it. */
export async function loadModel(path = 'models/tower.glb'): Promise<THREE.Group> {
  const three = resolve(require.resolve('three'), '../..');
  // A plain script in a package of modules: neither `import` nor `require` gives its one global.
  const script = readFileSync(`${three}/examples/jsm/libs/draco/gltf/draco_decoder.js`, 'utf8');
  const draco = await new Function('require', '__dirname', `${script};return DracoDecoderModule`)(
    require,
    three,
  )();
  const glb = readFileSync(resolve(PKG, '../assets', path));
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.toString('utf8', 20, jsonEnd));
  const root = new THREE.Group();
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    for (const { extensions } of gltf.meshes[node.mesh].primitives) {
      const { bufferView, attributes } = extensions.KHR_draco_mesh_compression;
      const { byteOffset = 0, byteLength } = gltf.bufferViews[bufferView];
      const bytes = new Int8Array(
        glb.subarray(jsonEnd + 8 + byteOffset, jsonEnd + 8 + byteOffset + byteLength),
      );
      const decoder = new draco.Decoder();
      const mesh = new draco.Mesh();
      decoder.DecodeArrayToMesh(bytes, bytes.length, mesh);
      const out = new draco.DracoFloat32Array();
      decoder.GetAttributeFloatForAllPoints(
        mesh,
        decoder.GetAttributeByUniqueId(mesh, attributes.POSITION),
        out,
      );
      const position = Float32Array.from({ length: out.size() }, (_, i) => out.GetValue(i));
      const face = new draco.DracoInt32Array();
      const index = new Uint32Array(mesh.num_faces() * 3);
      for (let f = 0; f < mesh.num_faces(); f++) {
        decoder.GetFaceFromMesh(mesh, f, face);
        for (let k = 0; k < 3; k++) index[f * 3 + k] = face.GetValue(k);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      const part = new THREE.Mesh(geometry);
      part.name = node.name;
      if (node.translation) part.position.fromArray(node.translation);
      if (node.rotation) part.quaternion.fromArray(node.rotation);
      if (node.scale) part.scale.fromArray(node.scale);
      root.add(part);
    }
  }
  root.updateMatrixWorld(true);
  return root;
}

/** The tower as `ModelLoader` hands it to the physics: centred, with its measurements. */
export async function loadTower() {
  const root = await loadModel();
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  root.updateMatrixWorld(true);
  return {
    root,
    modelRadius: box.getBoundingSphere(new THREE.Sphere()).radius,
    modelBottomY: box.min.y - center.y,
    modelTopY: box.max.y - center.y,
  };
}
