document.addEventListener('DOMContentLoaded', function() {
    const inputSetsContainer = document.getElementById('input-sets-container');
    const addSetBtn = document.getElementById('addSetBtn');
    const calculateTotalBtn = document.getElementById('calculateTotalBtn');
    const resetBtn = document.getElementById('resetBtn');
    const shiftSelect = document.getElementById('shift');
    
    const durationInput = document.getElementById('duration');
    const delayInput = document.getElementById('delay');
    const totalInput = document.getElementById('total');
    const errorMessage = document.getElementById('error-message');
    
    const resultsContainer = document.getElementById('results-container');
    const detailedResultsContainer = document.getElementById('detailed-results-container');
    
    const delayChangeShiftInput = document.getElementById('delayChangeShift');

    let inputSetCount = 1;

    const flatpickrConfig = {
        enableTime: true,
        noCalendar: true,
        dateFormat: "H:i",
        time_24hr: true,
    };
    
    function initializeFlatpickr(selector) {
        flatpickr(selector, flatpickrConfig);
    }
    
    initializeFlatpickr('.start-time');
    initializeFlatpickr('.stop-time');
    initializeFlatpickr('#delayChangeShift');

    const shiftStartTimes = {
        malam: 0, 
        pagi: 8 * 60,
        sore: 16 * 60,
    };
    
    const shiftRanges = {
        malam: [0, 8 * 60],
        pagi: [8 * 60, 16 * 60],
        sore: [16 * 60, 24 * 60]
    };

    function timeToMinutes(timeStr) {
        if (!timeStr) return null;
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    }

    function minutesToHHMM(totalMinutes) {
        if (isNaN(totalMinutes)) return '00:00';
        const sign = totalMinutes < 0 ? "-" : "";
        const absMinutes = Math.abs(totalMinutes);
        const hours = Math.floor(absMinutes / 60);
        const minutes = absMinutes % 60;
        return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }
    
    function formatTonnage(num) {
        if (num % 1 !== 0) {
            return num.toFixed(2);
        }
        return num.toString();
    }

    addSetBtn.addEventListener('click', function() {
        if (inputSetCount >= 10) return;
        inputSetCount++;

        const newSet = document.createElement('div');
        newSet.className = 'input-set';
        newSet.innerHTML = `
            <div class="input-group">
                <label>Start:</label>
                <input type="text" class="start-time" required placeholder="Pilih waktu...">
            </div>
            <div class="input-group">
                <label>Stop:</label>
                <input type="text" class="stop-time" required placeholder="Pilih waktu...">
            </div>
            <div class="input-group">
                <label>Coal Flow:</label>
                <select class="coal-flow">
                    <option value="280">280 T/H</option>
                    <option value="250">250 T/H</option>
                    <option value="200">200 T/H</option>
                </select>
            </div>
            <button class="btn-delete" title="Hapus set ini">–</button>
        `;
        inputSetsContainer.appendChild(newSet);

        initializeFlatpickr(newSet.querySelector('.start-time'));
        initializeFlatpickr(newSet.querySelector('.stop-time'));
        
        if (inputSetCount >= 10) addSetBtn.disabled = true;
    });
    
    inputSetsContainer.addEventListener('click', function(e) {
        if (e.target && e.target.classList.contains('btn-delete')) {
            e.target.parentElement.remove();
            inputSetCount = inputSetsContainer.querySelectorAll('.input-set').length;
            addSetBtn.disabled = false;
        }
    });

    calculateTotalBtn.addEventListener('click', function() {
        errorMessage.textContent = '';
        detailedResultsContainer.innerHTML = '';
        resultsContainer.style.display = 'none';

        let individualResults = [];
        let isInputValid = true;
        let previousStopMinutes = null;

        const allInputSets = inputSetsContainer.querySelectorAll('.input-set');
        
        const firstSet = allInputSets[0];
        const firstStartTime = firstSet.querySelector('.start-time').value;
        const firstStopTime = firstSet.querySelector('.stop-time').value;

        if (!firstStartTime || !firstStopTime) {
            errorMessage.textContent = 'Harap isi Start dan Stop di set pertama.';
            return;
        }

        const startMins = timeToMinutes(firstStartTime);
        let stopMins = timeToMinutes(firstStopTime);
        if (stopMins < startMins) {
            stopMins += 24 * 60;
        }
        
        const selectedShift = shiftSelect.value;
        const [shiftStart, shiftEnd] = shiftRanges[selectedShift];

        if (startMins < shiftStart || stopMins > shiftEnd) {
            errorMessage.textContent = 'Kamu salah Pilih Shift';
            return;
        }

        allInputSets.forEach((set, index) => {
            if (!isInputValid) return;

            const startTime = set.querySelector('.start-time').value;
            const stopTime = set.querySelector('.stop-time').value;
            const coalFlow = parseInt(set.querySelector('.coal-flow').value, 10);

            if (!startTime || !stopTime) {
                errorMessage.textContent = 'Harap isi semua waktu Start dan Stop.';
                isInputValid = false;
                return;
            }

            let startMinutes = timeToMinutes(startTime);
            let stopMinutes = timeToMinutes(stopTime);
            if (stopMinutes < startMinutes) stopMinutes += 24 * 60;
            
            const durationMinutes = stopMinutes - startMinutes;
            const tonnage = (coalFlow * durationMinutes) / 60;
            let delayMinutes = 0;
            
            if (index === 0) {
                const shiftStartMinute = shiftStartTimes[selectedShift];
                delayMinutes = startMinutes - shiftStartMinute;
            } else {
                delayMinutes = startMinutes - previousStopMinutes;
            }

            individualResults.push({ duration: durationMinutes, tonnage: tonnage, delay: delayMinutes, coalFlow: coalFlow });
            previousStopMinutes = stopMinutes;
        });

        if (isInputValid) {
            resultsContainer.style.display = 'block';
            let totalDurationMinutes = 0;
            let totalTonnage = 0;
            let totalDelayMinutes = 0;
            
            const delayChangeShiftMinutes = timeToMinutes(delayChangeShiftInput.value) || 0;

            individualResults.forEach((result, index) => {
                const resultCard = document.createElement('div');
                resultCard.className = 'detailed-result-card';
                resultCard.innerHTML = `
                    <h4>Set #${index + 1}<span class="coal-flow-display">${result.coalFlow} T/H</span></h4>
                    <p><span>Duration:</span> <span>${minutesToHHMM(result.duration)}</span></p>
                    <p><span>Delay:</span> <span>${minutesToHHMM(result.delay)}</span></p>
                    <p><span>Total:</span> <span>${formatTonnage(result.tonnage)}</span></p>
                `;
                detailedResultsContainer.appendChild(resultCard);
                
                totalDurationMinutes += result.duration;
                totalTonnage += result.tonnage;
                totalDelayMinutes += result.delay;
            });
            
            totalDelayMinutes += delayChangeShiftMinutes;

            durationInput.value = minutesToHHMM(totalDurationMinutes);
            totalInput.value = formatTonnage(totalTonnage);
            delayInput.value = minutesToHHMM(totalDelayMinutes);
        }
    });
    
    resetBtn.addEventListener('click', function() {
        const allSets = inputSetsContainer.querySelectorAll('.input-set');
        for (let i = allSets.length - 1; i > 0; i--) {
            allSets[i].remove();
        }

        const firstSet = inputSetsContainer.querySelector('.input-set');
        firstSet.querySelector('.start-time')._flatpickr.clear();
        firstSet.querySelector('.stop-time')._flatpickr.clear();
        firstSet.querySelector('.coal-flow').selectedIndex = 0;
        
        shiftSelect.selectedIndex = 0;
        delayChangeShiftInput.value = '00:15';
        
        resultsContainer.style.display = 'none';
        errorMessage.textContent = '';
        
        inputSetCount = 1;
        addSetBtn.disabled = false;
    });
});
