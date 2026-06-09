import * as THREE from 'three';

export class Renderer {
    constructor() {
        const canvas = document.getElementById('game-canvas');
        if (!canvas) {
            throw new Error("Target canvas element with ID 'game-canvas' was not found in the DOM.");
        }

        this.renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.4;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87ceeb);
        this.scene.fog = new THREE.Fog(0x87ceeb, 30, 60);

        const fov = 55;
        const aspect = window.innerWidth / (window.innerHeight || 1);
        const near = 0.1;
        const far = 200;
        this.camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
        
        this.cameraBasePos = new THREE.Vector3(16, 10, 22);
        this.cameraBaseLookAt = new THREE.Vector3(16, 9, 0);
        this.camera.position.copy(this.cameraBasePos);
        this.camera.lookAt(this.cameraBaseLookAt);
        
        this.cameraMode = 'static';
        this.cameraTransitionTime = 0;
        this.cameraTransitionDuration = 0;
        this.cameraStartPos = new THREE.Vector3();
        this.cameraEndPos = new THREE.Vector3();
        this.cameraStartLookAt = new THREE.Vector3();
        this.cameraEndLookAt = new THREE.Vector3();
        this.cameraCurrentLookAt = this.cameraBaseLookAt.clone();

        this.setupLighting();

        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshStandardMaterial({ color: 0x22c55e });
        this.testMesh = new THREE.Mesh(geometry, material);
        this.testMesh.visible = false;
        this.scene.add(this.testMesh);

        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    setupLighting() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        this.scene.add(ambientLight);

        const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
        mainLight.position.set(16, 25, 15);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.camera.near = 0.5;
        mainLight.shadow.camera.far = 50;
        mainLight.shadow.camera.left = -22;
        mainLight.shadow.camera.right = 22;
        mainLight.shadow.camera.top = 20;
        mainLight.shadow.camera.bottom = -5;
        mainLight.shadow.bias = -0.0003;
        mainLight.shadow.normalBias = 0.02;
        this.scene.add(mainLight);
        this.mainLight = mainLight;

        const fillLight = new THREE.DirectionalLight(0xffffcc, 0.4);
        fillLight.position.set(-10, 15, 10);
        this.scene.add(fillLight);

        const rimLight = new THREE.DirectionalLight(0xffcc99, 0.3);
        rimLight.position.set(32, 10, -5);
        this.scene.add(rimLight);
    }

    updateCamera(deltaTime) {
        if (this.cameraMode === 'static') {
            const targetPos = this.cameraBasePos.clone();
            const targetLookAt = this.cameraBaseLookAt.clone();
            
            this.camera.position.lerp(targetPos, 0.05);
            this.cameraCurrentLookAt.lerp(targetLookAt, 0.05);
            this.camera.lookAt(this.cameraCurrentLookAt);
        } else if (this.cameraMode === 'transition') {
            this.cameraTransitionTime += deltaTime;
            const t = Math.min(this.cameraTransitionTime / this.cameraTransitionDuration, 1);
            const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            
            this.camera.position.lerpVectors(this.cameraStartPos, this.cameraEndPos, eased);
            this.cameraCurrentLookAt.lerpVectors(this.cameraStartLookAt, this.cameraEndLookAt, eased);
            this.camera.lookAt(this.cameraCurrentLookAt);
            
            if (t >= 1) {
                this.cameraMode = 'static';
            }
        }
    }

    triggerStageClear() {
        this.cameraMode = 'transition';
        this.cameraTransitionTime = 0;
        this.cameraTransitionDuration = 2.0;
        this.cameraStartPos.copy(this.camera.position);
        this.cameraEndPos.set(16, 12, 18);
        this.cameraStartLookAt.copy(this.cameraCurrentLookAt);
        this.cameraEndLookAt.set(16, 9, 0);
    }

    triggerStageStart() {
        this.cameraMode = 'transition';
        this.cameraTransitionTime = 0;
        this.cameraTransitionDuration = 1.5;
        this.cameraStartPos.copy(this.camera.position);
        this.cameraEndPos.copy(this.cameraBasePos);
        this.cameraStartLookAt.copy(this.cameraCurrentLookAt);
        this.cameraEndLookAt.copy(this.cameraBaseLookAt);
    }

    onWindowResize() {
        if (window.innerHeight <= 0) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }

    render() {
        this.renderer.render(this.scene, this.camera);
    }
}

export default Renderer;
