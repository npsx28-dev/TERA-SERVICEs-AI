import React, { useState, useEffect } from 'react';
import { differenceInSeconds, parseISO } from 'date-fns';

export const CountdownTimer: React.FC<{ targetDate: string }> = ({ targetDate }) => {
    const [remaining, setRemaining] = useState(() => Math.max(0, differenceInSeconds(parseISO(targetDate), new Date())));

    useEffect(() => {
        const timer = setInterval(() => {
            const diff = Math.max(0, differenceInSeconds(parseISO(targetDate), new Date()));
            setRemaining(diff);
            if (diff === 0) clearInterval(timer);
        }, 1000);
        return () => clearInterval(timer);
    }, [targetDate]);

    if (remaining === 0) return <span className="text-success font-bold text-xs">Arriving Soon</span>;
    
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor((remaining % 86400) / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);

    return <span className="text-accent font-mono font-bold text-xs">
        {days > 0 ? `${days}d ` : ''}
        {hours.toString().padStart(2, '0')}:{minutes.toString().padStart(2, '0')}
    </span>;
};
