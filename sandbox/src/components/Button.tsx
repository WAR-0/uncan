import React from 'react';

interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onClick,
  variant = 'primary',
  disabled = false
}) => {
  const getClassName = () => {
    const base = 'px-4 py-2 rounded font-semibold';
    const variants = {
      primary: 'bg-blue-500 text-white hover:bg-blue-600',
      secondary: 'bg-gray-300 text-gray-700 hover:bg-gray-400',
      danger: 'bg-red-500 text-white hover:bg-red-600'
    };
    
    return `${base} ${variants[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`;
  };
  
  return (
    <button
      className={getClassName()}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );
};// Component update #4
// Component update #2
// Component update #3
// Component update #4
// Component update #5
// Component update #6
// Component update #7
// Component update #4
// Component update #5
// Component update #6
// Component update #7
// Component update #11
// Component update #14
// Component update #15
// Component update #16
// Component update #17
// Component update #18
// Component update #19
// Component update #24
// Component update #25
// Component update #27
// Component update #28
// Component update #29
// Component update #30
// Component update #31
// Component update #33
// Component update #35
// Component update #41
// Component update #42
// Component update #43
// Component update #44
// Component update #45
// Component update #46
// Component update #49
// Component update #53
// Component update #54
// Component update #55
// Component update #56
// Component update #57
// Component update #58
// Component update #59
// Component update #60
// Component update #61
// Component update #62
// Component update #68
// Component update #69
// Component update #70
// Component update #71
// Component update #72
// Component update #75
// Component update #77
// Component update #78
// Component update #79
// Component update #80
// Component update #81
// Component update #82
// Component update #83
// Component update #88
// Component update #89
// Component update #90
// Component update #91
