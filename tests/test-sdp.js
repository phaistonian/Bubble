import playwright from 'playwright';

async function testSDP() {
    const browser = await playwright.chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto('about:blank');

    const result = await page.evaluate(async () => {
        const pc1 = new RTCPeerConnection();
        pc1.createDataChannel('test');
        const offer = await pc1.createOffer();
        const sdp = offer.sdp;

        const pc2 = new RTCPeerConnection();
        let errTrimmed = null;
        try {
            await pc2.setRemoteDescription({ type: 'offer', sdp: sdp.trim() });
        } catch (e) {
            errTrimmed = e.toString();
        }

        const pc3 = new RTCPeerConnection();
        let errTrimmedWithCRLF = null;
        try {
            await pc3.setRemoteDescription({ type: 'offer', sdp: sdp.trim() + '\r\n' });
        } catch (e) {
            errTrimmedWithCRLF = e.toString();
        }

        return {
            errTrimmed,
            errTrimmedWithCRLF
        };
    });

    console.log(JSON.stringify(result, null, 2));
    await browser.close();
}

testSDP();
