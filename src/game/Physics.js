export class Physics {
    static applyGravity(player, deltaTime) {
        const gravity = -22;
        player.vy += gravity * deltaTime;

        if (player.vy < -28) {
            player.vy = -28;
        }

        if (player.vy > 0 && !player.isGrounded) {
            const keys = player._currentKeys || {};
            const jumpHeld = keys['Space'] || false;
            if (!jumpHeld && player.vy > 4) {
                player.vy += -12 * deltaTime;
            }
        }
    }

    static resolveCollisions(player, platforms, keys, deltaTime = 0.016) {
        const activeKeys = keys || {};
        player._currentKeys = activeKeys;
        const wasGrounded = player.isGrounded;
        player.isGrounded = false;

        const isDroppingDown = player.wantsDropDown || 
            ((activeKeys['ArrowDown'] || activeKeys['KeyS']) && activeKeys['Space']);

        let bestLandingY = -Infinity;
        let landed = false;

        platforms.forEach(plat => {
            const platLeft = plat.x - plat.width / 2;
            const platRight = plat.x + plat.width / 2;
            const platBottom = plat.y - plat.height / 2;
            const platTop = plat.y + plat.height / 2;

            const pLeft = player.x - player.width / 2;
            const pRight = player.x + player.width / 2;
            const pBottom = player.y;
            const pTop = player.y + player.height;

            const overlapX = pRight > platLeft && pLeft < platRight;
            const overlapY = pTop > platBottom && pBottom < platTop;

            if (overlapX && overlapY) {
                if (plat.isPassThrough) {
                    const prevBottom = player.y - player.vy * deltaTime;
                    if (prevBottom >= platTop - 0.15 && pBottom <= platTop + 0.05 && !isDroppingDown && player.vy <= 0) {
                        if (platTop > bestLandingY) {
                            bestLandingY = platTop;
                            landed = true;
                        }
                    }
                } else {
                    if (player.vy > 0) {
                        const isCloseToLeft = Math.abs(player.x - platLeft) < 0.3;
                        const isCloseToRight = Math.abs(player.x - platRight) < 0.3;

                        if (pTop > platTop && isCloseToLeft) {
                            player.x = platLeft + player.width / 2;
                            player.y = platTop;
                            player.vy = 0;
                            player.isGrounded = true;
                            return;
                        } else if (pTop > platTop && isCloseToRight) {
                            player.x = platRight - player.width / 2;
                            player.y = platTop;
                            player.vy = 0;
                            player.isGrounded = true;
                            return;
                        } else {
                            player.y = platBottom - player.height;
                            player.vy = 0;
                            return;
                        }
                    } else {
                        const overlapWidth = Math.min(pRight - platLeft, platRight - pLeft);
                        const overlapHeight = Math.min(pTop - platBottom, platTop - pBottom);

                        if (overlapWidth < overlapHeight) {
                            if (player.x < plat.x) {
                                player.x -= overlapWidth;
                            } else {
                                player.x += overlapWidth;
                            }
                            player.vx = 0;
                        } else {
                            if (player.vy <= 0) {
                                player.y = platTop;
                                player.vy = 0;
                                player.isGrounded = true;
                            } else {
                                player.y = platBottom - player.height;
                                player.vy = 0;
                            }
                        }
                    }
                }
            }
        });

        if (landed && !player.isGrounded) {
            player.y = bestLandingY;
            player.vy = 0;
            player.isGrounded = true;
        }
    }

    static wrapBoundaries(player, worldWidth, worldHeight) {
        if (typeof player.x !== 'number' || isNaN(player.x) || !isFinite(player.x) ||
            typeof player.y !== 'number' || isNaN(player.y) || !isFinite(player.y)) {
            player.x = worldWidth / 2;
            player.y = worldHeight / 2;
            player.vx = 0;
            player.vy = 0;
            return;
        }

        if (worldWidth > 0) {
            player.x = ((player.x % worldWidth) + worldWidth) % worldWidth;
        }

        if (worldHeight > 0) {
            player.y = ((player.y % worldHeight) + worldHeight) % worldHeight;
        }
    }
}

export default Physics;
