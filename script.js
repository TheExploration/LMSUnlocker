// ==UserScript==
// @name         LMS Progress Unlocker
// @namespace    http://tampermonkey.net/
// @version      1.7
// @description  Prevents player from pausing on unfocus, keeps progress bar seekable, and adds a button to instantly set progress to 100%.
// @author       kclu
// @include      https://lms.*/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // -------------------------------------------------------------------------
    // FEATURE 3: PREVENT PAUSE ON TAB UNFOCUS
    // -------------------------------------------------------------------------

    /**
     * Prevents the page from detecting when the tab is hidden (unfocused).
     * This stops the player from auto-pausing.
     */
    function preventPauseOnUnfocus() {
        try {
            // 1. Override the document properties to always report as "visible"
            Object.defineProperty(document, 'hidden', { get: () => false });
            Object.defineProperty(document, 'visibilityState', { get: () => 'visible' });

            // 2. Stop the 'visibilitychange' event from ever reaching other listeners.
            // We use the 'capture' phase (true) to ensure this listener runs FIRST.
            window.addEventListener('visibilitychange', (event) => {
                event.stopImmediatePropagation();
                console.log("LMS Focus: Blocked 'visibilitychange' event.");
            }, true); // 'true' for capture phase

            console.log("LMS Focus: 'Always Focused' mode is active. Player should not pause on tab switch.");
        } catch (e) {
            console.error("LMS Focus: Failed to apply 'Always Focused' hooks.", e);
        }
    }

    // --- Run this new feature immediately ---
    preventPauseOnUnfocus();


    // -------------------------------------------------------------------------
    // (Original script features below)
    // -------------------------------------------------------------------------

    // Global variables for elements
    let seekControl = null;
    let rangeInput = null;
    let observerActive = false; // Flag to prevent multiple observers
    let checkInterval = null; // **FIX 1: Declared in the main scope**

    // -------------------------------------------------------------------------
    // FEATURE 1: AUTO-UNLOCK (Continuous Monitoring)
    // -------------------------------------------------------------------------

    /**
     * Function to check and unlock the progress bar by removing restrictions.
     */
    function unlockProgressBar() {
        if (!seekControl || !rangeInput) {
            return;
        }

        let unlocked = false;

        // Check 1: Remove the 'read-only' class from the seek control container
        if (seekControl.classList.contains('read-only')) {
            seekControl.classList.remove('read-only');
            unlocked = true;
        }

        // Check 2: Remove the 'disabled' attribute from the range input
        if (rangeInput.disabled === true) {
            rangeInput.disabled = false;
            unlocked = true;
        }

        if (unlocked) {
            console.log("LMS Progress Auto-Unlock: Detected lock and removed restrictions.");
        }
    }

    /**
     * Set up the MutationObserver to monitor the page elements for lock changes.
     */
    function setupAutoUnlockObserver() {
        // **FIX 3: Add guard clause to prevent multiple observers**
        if (observerActive || !seekControl || !rangeInput) {
            return;
        }

        // 1. Initial unlock check
        unlockProgressBar();

        // 2. Set up the observer configuration
        const config = {
            attributes: true,
            attributeFilter: ['class', 'disabled'],
            subtree: true
        };

        // 3. Create a callback function
        const callback = function(mutationsList) {
            for (const mutation of mutationsList) {
                if (mutation.type === 'attributes') {
                    unlockProgressBar();
                    break;
                }
            }
        };

        // 4. Create and start the observer
        const observer = new MutationObserver(callback);
        observer.observe(seekControl, config);
        observer.observe(rangeInput, config);

        observerActive = true; // Set the flag
        console.log("LMS Progress Auto-Unlock: Monitoring is active.");
    }

    // -------------------------------------------------------------------------
    // FEATURE 2: MAX PROGRESS BUTTON
    // -------------------------------------------------------------------------

    /**
     * Function to set progress to 100% and dispatch completion events.
     */
    function maximizeProgressBar() {
        if (!seekControl || !rangeInput) {
            console.error("LMS Max Progress: Progress bar elements not found for maximization.");
            return;
        }

        // Ensure it's unlocked before setting value
        unlockProgressBar();

        // 1. Set the value to maximum
        const maxValue = rangeInput.max;
        rangeInput.value = maxValue;

        // 2. Visually update the fill bar
        const progressBarFill = seekControl.querySelector('.progress-bar-fill');
        if (progressBarFill) {
            progressBarFill.style.width = '100%';
        }

        // 3. Dispatch 'input' and 'change' events (This triggers completion logic)
        rangeInput.dispatchEvent(new Event('input', { bubbles: true }));
        rangeInput.dispatchEvent(new Event('change', { bubbles: true }));

        console.log("LMS Max Progress: Progress set to 100% successfully! Click 'Next' or 'Submit'.");

        // Change button color for visual confirmation
        const button = document.getElementById('maximize-progress-button');
        if (button) {
            button.style.backgroundColor = '#1e8449'; // Green color for success
        }
    }

    /**
     * Function to create and insert the Max Progress button.
     */
    function createMaximizeButton() {
        // **FIX 2: Add guard clause to prevent duplicate buttons**
        if (document.getElementById('maximize-progress-button')) {
            return;
        }

        const bottomBar = document.getElementById('bottom-bar');
        const playbackControls = bottomBar ? bottomBar.querySelector('#playback-controls') : null;

        if (!playbackControls) {
            console.log("LMS Max Progress: Playback controls container not found. Cannot insert button.");
            return;
        }

        // 1. Create the button element
        const button = document.createElement('button');
        button.textContent = 'Max Progress';
        button.id = 'maximize-progress-button';
        button.setAttribute('aria-label', 'Maximize video progress to 100%');

        // 2. Apply styling
        button.style.cssText = `
            position: relative;
            float: right;
            top: 0px;
            transform: none;
            z-index: 100;
            background-color: #A6192E; /* Theme's highlight color */
            color: white;
            border: none;
            padding: 5px 10px;
            cursor: pointer;
            font-size: 14px;
            border-radius: 4px;
            margin-right: 5px;
            height: 30px;
            line-height: 18px;
            box-sizing: border-box;
        `;

        // 3. Attach the click handler
        button.addEventListener('click', maximizeProgressBar);

        // 4. Insert the button after the seek bar
        const seekElement = playbackControls.querySelector('#seek');
        if (seekElement) {
            seekElement.insertAdjacentElement('afterend', button);
        } else {
            playbackControls.appendChild(button);
        }

        console.log("LMS Max Progress: 'Max Progress' button successfully created.");
    }


    // -------------------------------------------------------------------------
    // INITIALIZATION
    // -------------------------------------------------------------------------

    /**
     * Find necessary elements and start both features.
     */
    function initializeFeatures() {
        const initialSeekControl = document.querySelector('.cs-seekcontrol');
        const initialRangeInput = initialSeekControl ? initialSeekControl.querySelector('input[type="range"]') : null;

        if (initialSeekControl && initialRangeInput) {
            seekControl = initialSeekControl;
            rangeInput = initialRangeInput;

            // Start the auto-unlock monitoring
            setupAutoUnlockObserver();

            // Create and place the button
            createMaximizeButton();

            return true;
        }
        return false;
    }


    // Use an interval to repeatedly check for the progress bar elements to be loaded.
    let attempts = 0;
    const maxAttempts = 20; // Check for up to 10 seconds (20 * 500ms)

    function checkAndInitialize() {
        if (initializeFeatures()) {
            clearInterval(checkInterval); // This will now correctly find and clear the interval
        } else if (attempts++ >= maxAttempts) {
            clearInterval(checkInterval);
            console.error("LMS Script: Failed to find progress bar elements after several attempts.");
        }
    }

    // Because we are running at document-start, the DOM might not be ready.
    // We must wait for the DOM to be interactive or complete.
    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', () => {
            // **FIX 1 (continued): Assign to the outer variable, don't re-declare with 'let'**
            checkInterval = setInterval(checkAndInitialize, 500);
        });
    } else {
        // DOM is already ready
        // **FIX 1 (continued): Assign to the outer variable, don't re-declare with 'let'**
        checkInterval = setInterval(checkAndInitialize, 500);
    }

})();
