document.addEventListener('DOMContentLoaded', () => {
    // ==========================================================================
    // DOM Elements
    // ==========================================================================
    
    // Inputs and Sliders
    const inputAmount = document.getElementById('input-amount');
    const sliderAmount = document.getElementById('slider-amount');
    const inputInterest = document.getElementById('input-interest');
    const sliderInterest = document.getElementById('slider-interest');
    const inputTenure = document.getElementById('input-tenure');
    const sliderTenure = document.getElementById('slider-tenure');
    // Groups for validation error styling
    const groupAmount = document.getElementById('group-amount');
    const groupInterest = document.getElementById('group-interest');
    const groupTenure = document.getElementById('group-tenure');
    // Metrics Display
    const valEmi = document.getElementById('val-emi');
    const valInterest = document.getElementById('val-interest');
    const valTotal = document.getElementById('val-total');
    // Chart Center Label & Legend Details
    const lblRatioVal = document.getElementById('lbl-ratio-val');
    const legendPrincipal = document.getElementById('legend-val-principal');
    const legendInterest = document.getElementById('legend-val-interest');
    // Reset & Accordion
    const btnReset = document.getElementById('btn-reset');
    const accordionTrigger = document.getElementById('amortization-trigger');
    const accordionContent = document.getElementById('amortization-content');
    const tableBody = document.getElementById('amortization-tbody');
    let emiChart = null;
    // ==========================================================================
    // Formatting Helpers
    // ==========================================================================
    
    // Format currency to Indian style (e.g. ₹10,00,000)
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };
    // ==========================================================================
    // Range Slider Track Highlight
    // ==========================================================================
    
    // Dynamically styles the slider track to highlight the filled portion (left of thumb)
    const updateSliderHighlight = (slider) => {
        const min = parseFloat(slider.min) || 0;
        const max = parseFloat(slider.max) || 100;
        const val = parseFloat(slider.value) || 0;
        const percent = ((val - min) / (max - min)) * 100;
        
        // Use design system colors
        slider.style.background = `linear-gradient(to right, #6366f1 0%, #a855f7 ${percent}%, rgba(255, 255, 255, 0.1) ${percent}%, rgba(255, 255, 255, 0.1) 100%)`;
    };
    // Initialize all slider highlights on startup
    const initSliderHighlights = () => {
        [sliderAmount, sliderInterest, sliderTenure].forEach(slider => {
            updateSliderHighlight(slider);
        });
    };
    // ==========================================================================
    // Validation Rules & Feedback
    // ==========================================================================
    
    const validateInputs = () => {
        let isValid = true;
        // Validate Loan Amount (₹10,000 to ₹10,000,000)
        const amountVal = parseFloat(inputAmount.value);
        if (isNaN(amountVal) || amountVal < 10000 || amountVal > 10000000) {
            groupAmount.classList.add('has-error');
            isValid = false;
        } else {
            groupAmount.classList.remove('has-error');
        }
        // Validate Interest Rate (1% to 30%)
        const interestVal = parseFloat(inputInterest.value);
        if (isNaN(interestVal) || interestVal < 1 || interestVal > 30) {
            groupInterest.classList.add('has-error');
            isValid = false;
        } else {
            groupInterest.classList.remove('has-error');
        }
        // Validate Tenure (1 to 40 Years)
        const tenureVal = parseInt(inputTenure.value, 10);
        if (isNaN(tenureVal) || tenureVal < 1 || tenureVal > 40) {
            groupTenure.classList.add('has-error');
            isValid = false;
        } else {
            groupTenure.classList.remove('has-error');
        }
        return isValid;
    };
    // ==========================================================================
    // Core EMI Calculations & UI Rendering
    // ==========================================================================
    
    const calculateEMI = () => {
        if (!validateInputs()) {
            // Set results to default zero states if input is invalid
            valEmi.textContent = '₹0';
            valInterest.textContent = '₹0';
            valTotal.textContent = '₹0';
            legendPrincipal.textContent = '₹0';
            legendInterest.textContent = '₹0';
            lblRatioVal.textContent = '0%';
            tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">Please correct validation errors to view details.</td></tr>';
            
            // Render chart with empty dataset
            updateChart(0, 0);
            return;
        }
        const principal = parseFloat(inputAmount.value);
        const annualRate = parseFloat(inputInterest.value);
        const tenureYears = parseInt(inputTenure.value, 10);
        // Monthly Interest Rate & Total Months
        const monthlyRate = annualRate / (12 * 100);
        const totalMonths = tenureYears * 12;
        let monthlyEMI = 0;
        if (monthlyRate === 0) {
            monthlyEMI = principal / totalMonths;
        } else {
            // Standard EMI Formula: P * r * (1+r)^n / ((1+r)^n - 1)
            monthlyEMI = principal * monthlyRate * Math.pow(1 + monthlyRate, totalMonths) / (Math.pow(1 + monthlyRate, totalMonths) - 1);
        }
        const totalPayment = monthlyEMI * totalMonths;
        const totalInterest = totalPayment - principal;
        // Render Summary Stats
        valEmi.textContent = formatCurrency(monthlyEMI);
        valInterest.textContent = formatCurrency(totalInterest);
        valTotal.textContent = formatCurrency(totalPayment);
        legendPrincipal.textContent = formatCurrency(principal);
        legendInterest.textContent = formatCurrency(totalInterest);
        // Calculate Interest Ratio Percentage
        const interestRatio = totalPayment > 0 ? (totalInterest / totalPayment) * 100 : 0;
        lblRatioVal.textContent = `${interestRatio.toFixed(1)}%`;
        // Update visual chart
        updateChart(principal, totalInterest);
        // Generate Amortization Table
        generateAmortizationSchedule(principal, monthlyRate, monthlyEMI, tenureYears);
    };
    // ==========================================================================
    // Amortization Schedule Generation
    // ==========================================================================
    
    const generateAmortizationSchedule = (principal, monthlyRate, monthlyEMI, tenureYears) => {
        let remainingBalance = principal;
        let scheduleHTML = '';
        
        for (let year = 1; year <= tenureYears; year++) {
            let yearlyInterestPaid = 0;
            let yearlyPrincipalPaid = 0;
            // Calculate monthly breakdown for the 12 months of this year
            for (let month = 1; month <= 12; month++) {
                const interestForMonth = remainingBalance * monthlyRate;
                let principalForMonth = monthlyEMI - interestForMonth;
                // Adjust for the final month's rounding errors
                if (remainingBalance < principalForMonth) {
                    principalForMonth = remainingBalance;
                }
                yearlyInterestPaid += interestForMonth;
                yearlyPrincipalPaid += principalForMonth;
                remainingBalance -= principalForMonth;
                if (remainingBalance < 0.01) {
                    remainingBalance = 0;
                }
            }
            const totalYearlyPayment = yearlyPrincipalPaid + yearlyInterestPaid;
            scheduleHTML += `
                <tr>
                    <td>Year ${year}</td>
                    <td>${formatCurrency(yearlyPrincipalPaid)}</td>
                    <td>${formatCurrency(yearlyInterestPaid)}</td>
                    <td>${formatCurrency(totalYearlyPayment)}</td>
                    <td>${formatCurrency(remainingBalance)}</td>
                </tr>
            `;
            if (remainingBalance === 0) break;
        }
        tableBody.innerHTML = scheduleHTML;
    };
    // ==========================================================================
    // Chart.js Doughnut Config & Animation
    // ==========================================================================
    
    const updateChart = (principal, interest) => {
        const ctx = document.getElementById('emi-chart').getContext('2d');
        if (emiChart) {
            // Update existing chart dataset values
            emiChart.data.datasets[0].data = [principal, interest];
            emiChart.update();
        } else {
            // Create a new Chart.js instance with premium colors and animations
            emiChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Principal Amount', 'Total Interest'],
                    datasets: [{
                        data: [principal, interest],
                        backgroundColor: ['#6366f1', '#a855f7'],
                        borderWidth: 0,
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '76%',
                    plugins: {
                        legend: {
                            display: false // Using custom CSS legend instead
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    let label = context.label || '';
                                    if (label) {
                                        label += ': ';
                                    }
                                    if (context.parsed !== null) {
                                        label += formatCurrency(context.parsed);
                                    }
                                    return label;
                                }
                            },
                            backgroundColor: 'rgba(15, 17, 28, 0.95)',
                            titleFont: { family: 'Outfit', size: 12 },
                            bodyFont: { family: 'Inter', size: 12 },
                            borderColor: 'rgba(255,255,255,0.08)',
                            borderWidth: 1,
                            padding: 10,
                            displayColors: true,
                            boxWidth: 8,
                            boxPadding: 4
                        }
                    }
                }
            });
        }
    };
    // ==========================================================================
    // Input Sync Handlers (Bidirectional Range & Text Box)
    // ==========================================================================
    
    // Amount Syncer
    inputAmount.addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (!isNaN(val)) {
            // Sync slider (clamp to slider bounds for visual sync)
            sliderAmount.value = Math.min(Math.max(val, sliderAmount.min), sliderAmount.max);
            updateSliderHighlight(sliderAmount);
        }
        calculateEMI();
    });
    sliderAmount.addEventListener('input', (e) => {
        inputAmount.value = e.target.value;
        updateSliderHighlight(sliderAmount);
        calculateEMI();
    });
    // Interest Rate Syncer
    inputInterest.addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (!isNaN(val)) {
            sliderInterest.value = Math.min(Math.max(val, sliderInterest.min), sliderInterest.max);
            updateSliderHighlight(sliderInterest);
        }
        calculateEMI();
    });
    sliderInterest.addEventListener('input', (e) => {
        inputInterest.value = e.target.value;
        updateSliderHighlight(sliderInterest);
        calculateEMI();
    });
    // Tenure Syncer
    inputTenure.addEventListener('input', (e) => {
        let val = parseInt(e.target.value, 10);
        if (!isNaN(val)) {
            sliderTenure.value = Math.min(Math.max(val, sliderTenure.min), sliderTenure.max);
            updateSliderHighlight(sliderTenure);
        }
        calculateEMI();
    });
    sliderTenure.addEventListener('input', (e) => {
        inputTenure.value = e.target.value;
        updateSliderHighlight(sliderTenure);
        calculateEMI();
    });
    // Reset Functionality
    btnReset.addEventListener('click', () => {
        // Restore Default values
        inputAmount.value = 1000000;
        sliderAmount.value = 1000000;
        inputInterest.value = 8.5;
        sliderInterest.value = 8.5;
        inputTenure.value = 20;
        sliderTenure.value = 20;
        // Clear all error indicators
        groupAmount.classList.remove('has-error');
        groupInterest.classList.remove('has-error');
        groupTenure.classList.remove('has-error');
        // Recalculate slider tracks & EMI
        initSliderHighlights();
        calculateEMI();
    });
    // ==========================================================================
    // Accordion Toggle
    // ==========================================================================
    
    accordionTrigger.addEventListener('click', () => {
        const isExpanded = accordionTrigger.getAttribute('aria-expanded') === 'true';
        
        // Toggle attribute state
        accordionTrigger.setAttribute('aria-expanded', !isExpanded);
        
        if (isExpanded) {
            // Collapse
            accordionContent.style.maxHeight = null;
        } else {
            // Expand (using scrollHeight to allow CSS animation transitions)
            accordionContent.style.maxHeight = `${accordionContent.scrollHeight}px`;
        }
    });
    // Handle window resizing to adjust open accordion height dynamically
    window.addEventListener('resize', () => {
        const isExpanded = accordionTrigger.getAttribute('aria-expanded') === 'true';
        if (isExpanded) {
            accordionContent.style.maxHeight = `${accordionContent.scrollHeight}px`;
        }
    });
    // ==========================================================================
    // Initialization
    // ==========================================================================
    
    // Set initial track highlights
    initSliderHighlights();
    
    // Perform initial calculations
    calculateEMI();
});
