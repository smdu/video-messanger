import {Link, Outlet} from 'react-router';

export const Layout = () => {
    return (
        <div className="sg-app-layout">
            <Outlet />
        </div>
    );
};
