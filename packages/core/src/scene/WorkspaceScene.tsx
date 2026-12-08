import { Canvas } from "@react-three/fiber";

/**
 * Gives every surface the same lightweight starting scene so real 3D features
 * can be developed once and carried consistently across deployments.
 */
export const WorkspaceScene = () => {
  return (
    <div className="workspace__scene" aria-label="Interactive 3D workspace">
      <Canvas camera={{ position: [4, 3, 5], fov: 45 }} dpr={[1, 1.5]}>
        <color attach="background" args={["#172033"]} />
        <ambientLight intensity={1.2} />
        <directionalLight position={[3, 5, 2]} intensity={2} />
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[1.3, 1.3, 1.3]} />
          <meshStandardMaterial color="#60a5fa" roughness={0.45} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <meshStandardMaterial color="#202b40" roughness={0.8} />
        </mesh>
      </Canvas>
    </div>
  );
};
