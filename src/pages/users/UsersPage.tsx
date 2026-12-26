import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/errors';
import type { User } from '../../api/types';
import { useUserList, useUserSearch } from '../../app/queries';
import { useSession } from '../../app/session';
import { count, dateTime, displayName } from '../../lib/format';
import { Button, ButtonLink } from '../../ui/controls';
import { Icon } from '../../ui/Icon';
import { Avatar, LoadError, Loading, PageHeader, StatusBadge } from '../../ui/layout';
import { UserPanel } from './UserPanel';

/** `sort` is the field name in simurgh-core. The API can't sort by first or last name. */
const COLUMNS = [
  { sort: 'username', name: 'Name', newestFirst: false },
  { sort: 'email', name: 'Email', newestFirst: false },
  { sort: 'status', name: 'Status', newestFirst: false },
  { sort: 'createdAt', name: 'Created', newestFirst: true },
  { sort: 'updatedAt', name: 'Last changed', newestFirst: true },
];
const SIZES = [20, 50, 100];

/** The table's state is in the address, so it survives a reload and the Back button. */
function useTableState() {
  const [params, setParams] = useSearchParams();
  const size = Number(params.get('size'));
  const change = (changes: Record<string, string | null>) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  return {
    page: Math.max(0, (Number.parseInt(params.get('page') ?? '1', 10) || 1) - 1),
    size: SIZES.includes(size) ? size : 20,
    sort: COLUMNS.some((column) => column.sort === params.get('sort')) ? params.get('sort')! : 'createdAt',
    descending: params.get('order') !== 'asc',
    find: params.get('find') ?? '',
    selected: params.get('user'),
    change,
  };
}

export function UsersPage() {
  const { can } = useSession();
  const table = useTableState();
  const { page, size, sort, descending, find } = table;
  const list = useUserList({ page, size, sort, descending }, !find);
  const search = useUserSearch(find);

  const missing = search.error instanceof ApiError && search.error.status === 404;
  const active = find ? search : list;
  const people: User[] | undefined = find ? (search.data ? [search.data] : missing ? [] : undefined) : list.data?.content;
  const selected = people?.find((user) => user.id === table.selected) ?? people?.[0];

  return (
    <>
      <PageHeader title="Users" about="People who can sign in to Simurgh, and what they have access to.">
        {can('USER_CREATE') && <ButtonLink kind="primary" icon="plus" to="/users/new">New user</ButtonLink>}
      </PageHeader>
      <div className="split">
        <section className="card" aria-label="All users">
          <div className="toolbar">
            <FindUser key={find} current={find} onFind={(username) => table.change({ find: username, user: null, page: null })} />
            {!find && list.data && <span className="muted">{count(list.data.totalElements, 'user')}</span>}
          </div>
          {people ? (
            <div className="table-scroll" aria-busy={active.isFetching}>
              <table className="user-table">
                <thead>
                  <tr>
                    {COLUMNS.map((column) => {
                      const on = !find && column.sort === sort;
                      return (
                        <th key={column.sort} scope="col" aria-sort={on ? (descending ? 'descending' : 'ascending') : undefined}>
                          {find ? column.name : (
                            <button
                              type="button"
                              className={on ? 'sort-button sorted' : 'sort-button'}
                              onClick={() => table.change({
                                sort: column.sort,
                                order: (on ? !descending : column.newestFirst) ? null : 'asc',
                                page: null,
                              })}
                            >
                              {column.name}
                              <span className={on && !descending ? 'sort-up' : undefined}><Icon name="down" size={13} /></span>
                            </button>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {people.map((user) => (
                    <tr key={user.id} className={user === selected ? 'selected' : undefined} onClick={() => table.change({ user: user.id })}>
                      <th scope="row">
                        <button type="button" className="person" aria-pressed={user === selected}>
                          <Avatar user={user} />
                          <span>
                            <span className="strong">{displayName(user)}</span>
                            <span className="muted small">{user.username}</span>
                          </span>
                        </button>
                      </th>
                      <td className="email" title={user.email ?? undefined}>{user.email ?? <span className="muted">Not set</span>}</td>
                      <td><StatusBadge status={user.status} /></td>
                      <td>{dateTime(user.createdAt)}</td>
                      <td>{dateTime(user.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {people.length === 0 && (
                <p className="state muted">
                  {find ? `No user has the username “${find}”. Enter the whole username.` : 'There are no users on this page.'}
                </p>
              )}
            </div>
          ) : active.error ? <LoadError error={active.error} retry={() => void active.refetch()} /> : <Loading />}
          {!find && list.data && (
            <div className="pager">
              <label className="muted">
                Rows per page
                <select value={size} onChange={(event) => table.change({ size: event.target.value, page: null })}>
                  {SIZES.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <div>
                {list.data.content.length > 0 && (
                  <span className="muted">
                    {page * size + 1}–{page * size + list.data.content.length} of {list.data.totalElements}
                  </span>
                )}
                <Button disabled={page === 0} onClick={() => table.change({ page: String(page), user: null })}>Previous</Button>
                <Button
                  disabled={page + 1 >= list.data.totalPages}
                  onClick={() => table.change({ page: String(page + 2), user: null })}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </section>
        {selected && <UserPanel key={selected.id} user={selected} />}
      </div>
    </>
  );
}

function FindUser({ current, onFind }: { current: string; onFind: (username: string | null) => void }) {
  const [text, setText] = useState(current);
  function submit(event: FormEvent) {
    event.preventDefault();
    onFind(text.trim() || null);
  }
  return (
    <form className="find" onSubmit={submit} role="search">
      <label>
        <Icon name="search" />
        <input
          type="text"
          aria-label="Find by full username"
          placeholder="Find by full username"
          autoCapitalize="none"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <Button type="submit">Find</Button>
      {current && <Button kind="link" onClick={() => onFind(null)}>Show all users</Button>}
    </form>
  );
}
